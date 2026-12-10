# 在 RunPod 上部署 Unlimited-SVG（给 /unlimited-svg 页面用）

目标：在 RunPod 租一台 GPU Pod，用 vLLM 跑 `baidu/Unlimited-SVG`，得到一个
https 的 OpenAI 兼容地址，填进网站后台 **Settings → AI → Unlimited-SVG**。

命令照搬官方 README 的 vLLM 部分，只改了两处：监听 `0.0.0.0`（RunPod 代理才能访问），
加了 `--api-key`（代理地址是公网可访问的，不加密钥谁都能用你的 GPU）。

> 价格、GPU 型号库存以 RunPod 控制台为准，下面不写具体价格。

---

## 1. 创建 Pod

在 RunPod 控制台 → **Pods → Deploy**：

| 选项              | 填什么                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| GPU               | 24 GB 显存、支持 BF16 的卡即可：RTX 4090、L4、RTX A5000、RTX 3090 都行（Ampere 及更新）。模型激活参数约 0.5B，权重约 7 GB，不需要 A100。 |
| CUDA 版本筛选     | 选 **13.x**。README 固定的 `torch==2.14.0`、`nvidia-cudnn-cu13` 需要支持 CUDA 13 的驱动，选低了 vLLM 起不来。                            |
| Template          | 任意较新的 **RunPod PyTorch** 模板（我们会建自己的虚拟环境，模板自带的 torch 用不到）。                                                  |
| Container Disk    | 30 GB                                                                                                                                    |
| Volume Disk       | 50 GB，挂载到 `/workspace`（虚拟环境和模型权重都放这里，Stop 再 Start 不用重装）                                                         |
| Expose HTTP Ports | 在模板默认端口后面加上 `10000`                                                                                                           |
| Expose TCP Ports  | 保留 `22`（想用 SSH 时用）                                                                                                               |
| 计费              | On-Demand。Spot 便宜但会被随时收回，网站上的任务会失败（会自动退积分，但体验差）。                                                       |

部署后记下 **Pod ID**（形如 `abc123xyz`）。对外地址是：

```
https://<POD_ID>-10000.proxy.runpod.net
```

## 2. 安装环境（只需做一次）

在 Pod 页面点 **Connect → Web Terminal**（或 SSH），执行：

```bash
cd /workspace
pip install -U uv
export HF_HOME=/workspace/hf
uv venv .venv-svg-vllm --python 3.12
uv pip install --python .venv-svg-vllm/bin/python \
  vllm==0.33.0 torch==2.14.0 nvidia-cudnn-cu13==9.24.0.43 \
  openai==3.60.0 pillow==13.0.0
```

把 vLLM 的图像处理器改成 2048 × 2048、不切块（README 原样）：

```bash
.venv-svg-vllm/bin/python - <<'PY'
import re
import sysconfig
from pathlib import Path

path = Path(sysconfig.get_path("purelib")) / "vllm/transformers_utils/processors/deepseek_ocr.py"
source = path.read_text()
for name, value in {"BASE_SIZE": 2048, "IMAGE_SIZE": 2048, "CROP_MODE": False}.items():
    source, count = re.subn(rf"^{name} = .+$", f"{name} = {value}", source, flags=re.M)
    if count != 1:
        raise RuntimeError(f"Cannot configure {name}")
temporary = path.with_suffix(".py.tmp")
temporary.write_text(source)
temporary.replace(path)
PY
```

生成一个 API 密钥，只保存在 Pod 的 volume 里：

```bash
openssl rand -hex 32 > /workspace/.unlimited_svg_key
chmod 600 /workspace/.unlimited_svg_key
cat /workspace/.unlimited_svg_key   # 复制下来，第 5 步填到后台
```

## 3. 启动脚本

```bash
cat > /workspace/start-unlimited-svg.sh <<'SH'
#!/usr/bin/env bash
set -euo pipefail
cd /workspace
export HF_HOME=/workspace/hf
VLLM_CUDNN_LIB="$PWD/.venv-svg-vllm/lib/python3.12/site-packages/nvidia/cudnn/lib"
export LD_LIBRARY_PATH="$VLLM_CUDNN_LIB${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
export VLLM_USE_V2_MODEL_RUNNER=0 TRITON_ALLOW_NON_CONSTEXPR_GLOBALS=1
exec .venv-svg-vllm/bin/vllm serve baidu/Unlimited-SVG \
  --served-model-name Unlimited-SVG --trust-remote-code \
  --no-enable-prefix-caching --mm-processor-cache-gb 0 \
  --limit-mm-per-prompt '{"image":1}' --max-model-len 32768 --max-num-seqs 1 \
  --gpu-memory-utilization 0.8 \
  --compilation-config '{"cudagraph_mode":"FULL_DECODE_ONLY","cudagraph_capture_sizes":[1,2,4,8]}' \
  --api-key "$(cat /workspace/.unlimited_svg_key)" \
  --host 0.0.0.0 --port 10000
SH
chmod +x /workspace/start-unlimited-svg.sh
```

用 tmux 跑，关掉终端也不会停：

```bash
tmux new -d -s svg /workspace/start-unlimited-svg.sh
tmux attach -t svg      # 看日志，Ctrl+B 再按 D 退出（不会停服务）
```

第一次启动会从 Hugging Face 下载权重，日志出现 `Application startup complete` 就好了。

## 4. 验证

在你自己电脑上（把 `<POD_ID>` 和 `<KEY>` 换掉）：

```bash
curl -s https://<POD_ID>-10000.proxy.runpod.net/v1/models -H "Authorization: Bearer <KEY>"
```

返回里有 `"id":"Unlimited-SVG"` 就通了。不带密钥应该返回 401，确认一下密钥确实生效了。

## 5. 填进网站后台

后台 **Settings → AI → Unlimited-SVG**：

| 字段              | 值                                           |
| ----------------- | -------------------------------------------- |
| Base URL          | `https://<POD_ID>-10000.proxy.runpod.net/v1` |
| API Key           | 第 2 步生成的密钥                            |
| Served model name | `Unlimited-SVG`                              |

保存后点 **Test**，显示 `Connected. Serving Unlimited-SVG.` 即可。然后用一个付费测试账号在
`/unlimited-svg` 上传一张 logo 跑一次，确认能出图、扣 160 积分；再试一次中途点 Stop，
确认积分退回。

## 6. 日常运维

- **Stop 再 Start**：Pod ID 不变，地址不变；`/workspace` 里的环境和权重都还在，只需重新执行
  `tmux new -d -s svg /workspace/start-unlimited-svg.sh`。Start 时如果那台机器的 GPU 被别人占了，
  RunPod 可能让你等或换机器——换机器（新 Pod）就要改后台的 Base URL。
- **Terminate** 会删掉 volume，下次要从第 2 步重来。
- **计费**：Pod 运行期间按小时计费，空闲也算；Stop 后只收 volume 存储费。
- **关机时把后台 Base URL 清空**：网站只看后台是否配置了地址来决定按钮能不能点，不会探测 Pod 是否在线。
  Pod 关了但地址还在的话，用户能点生成，但会失败（积分会自动退回）。清空后页面显示
  “server is being set up”。
- **排队与 100 秒限制**：`--max-num-seqs 1` 表示同一时间只画一张，其他用户的请求在 vLLM 里排队。
  RunPod 的 HTTP 代理经过 Cloudflare，**100 秒内没有任何响应就断开（524）**。正在画的请求一直在流式
  输出，不受影响；但排队的请求如果等超过 100 秒还没开始输出，会被断开，网站显示失败并退积分。
  用户多了以后可以试着把 `--max-num-seqs` 调到 2–4（24 GB 显存大概够，未实测，调完看日志里有没有
  显存不足），或者再开一台 Pod。

## 参考

- 官方仓库与 vLLM 命令：<https://github.com/baidu/Unlimited-SVG>
- RunPod 端口暴露与代理限制：<https://docs.runpod.io/pods/configuration/expose-ports>
