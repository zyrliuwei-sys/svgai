import type { Art } from '@/lib/vector-animation';

export const CHARACTER_IDS = [
  'fox',
  'duck',
  'astronaut',
  'mushroom',
  'telly',
] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

const INK = '#0a0d1a';
const line = `stroke="${INK}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"`;

/** Original characters, drawn as a body and a separate head in a 400 box. */
export const CHARACTERS: Record<CharacterId, Art> = {
  fox: {
    neck: { x: 200, y: 246 },
    headHeight: 200,
    body: `<path fill="#ff7a2f" ${line} d="M262 344C322 352 360 312 350 262C346 240 328 236 320 252C308 280 288 292 258 296Z"/><path fill="#fff4e2" ${line} d="M350 262C346 240 328 236 320 252C315 264 309 273 301 280C318 290 336 288 349 276C350 271 350 266 350 262Z"/><path fill="${INK}" ${line} d="M158 352h34v30h-46c0-16 4-24 12-30zM208 352h34c8 6 12 14 12 30h-46z"/><path fill="#3b5bff" ${line} d="M142 356C136 300 148 246 200 238C252 246 264 300 258 356C224 366 176 366 142 356Z"/><path fill="none" ${line} d="M180 262v26M220 262v26"/><path fill="#2a45d6" ${line} d="M168 316h64l-8 28h-48z"/><path fill="#3b5bff" ${line} d="M148 276C124 292 118 314 126 332C134 342 148 338 150 326M252 276C276 292 282 314 274 332C266 342 252 338 250 326"/>`,
    head: `<path fill="#ff7a2f" ${line} d="M102 138L92 44C92 34 102 32 110 38L160 78C186 70 214 70 240 78L290 38C298 32 308 34 308 44L298 138C316 178 284 244 200 250C116 244 84 178 102 138Z"/><path fill="${INK}" d="M112 62L118 104L142 86zM288 62L282 104L258 86z"/><path fill="#fff4e2" d="M106 172C130 158 168 168 200 204C232 168 270 158 294 172C290 210 254 244 200 246C146 244 110 210 106 172Z"/><path fill="none" ${line} d="M134 154c6-14 26-14 32 0M234 154c6-14 26-14 32 0"/><path fill="${INK}" d="M182 194h36c4 0 6 5 3 8l-15 14c-3 3-9 3-12 0l-15-14c-3-3-1-8 3-8z"/><path fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" d="M200 216v8M180 222c4 10 16 10 20 2c4 8 16 8 20-2"/><path fill="#ff4f6d" fill-opacity=".45" d="M112 186a14 9 0 1 0 28 0a14 9 0 1 0-28 0M260 186a14 9 0 1 0 28 0a14 9 0 1 0-28 0"/>`,
  },
  duck: {
    neck: { x: 204, y: 222 },
    headHeight: 172,
    body: `<path fill="#ff9a1f" ${line} d="M158 350v22h-26c-6 0-8 10 0 10h56v-32M232 350v22h-6c-6 0-8 10 0 10h52c6 0 6-8 0-10h-18v-22"/><path fill="#ffd53d" ${line} d="M92 262C76 246 64 262 74 286C88 336 138 360 204 360C272 360 310 322 304 272C300 236 272 218 242 206H168C158 244 130 262 92 262Z"/><path fill="#f4b90c" ${line} d="M142 286C176 280 206 284 224 296C216 326 176 334 150 318C138 310 134 296 142 286Z"/><path fill="#ff4f6d" ${line} d="M158 212C186 232 226 232 254 210L258 232C228 252 184 254 154 234Z"/><path fill="#ff4f6d" ${line} d="M238 236l34 32l-30 10l-22-36z"/>`,
    head: `<path fill="#ffd53d" ${line} d="M190 58C184 38 198 26 210 36C218 24 236 32 228 52C268 58 292 92 288 138C284 190 250 226 204 226C156 226 120 190 120 138C120 94 150 62 190 58Z"/><circle cx="172" cy="122" r="26" fill="#fff" ${line}/><circle cx="238" cy="122" r="26" fill="#fff" ${line}/><path fill="${INK}" d="M146 120a26 26 0 0 1 52 0zM212 120a26 26 0 0 1 52 0z"/><path fill="#d7ff3d" d="M154 112l14-12h10l-18 14zM220 112l14-12h10l-18 14z"/><path fill="#ff9a1f" ${line} d="M160 168C180 150 230 150 250 168C262 180 250 190 236 188C216 184 194 184 174 188C160 190 148 180 160 168Z"/><path fill="#e0560f" ${line} d="M174 188C194 184 216 184 236 188C230 208 180 208 174 188Z"/>`,
  },
  astronaut: {
    neck: { x: 200, y: 238 },
    headHeight: 204,
    body: `<path fill="#c9d2e6" ${line} d="M128 262h144v78H128z"/><path fill="#f5f7ff" ${line} d="M158 340h36v42h-48c-2-16 4-24 12-28zM206 340h36v14c8 4 14 12 12 28h-48z"/><path fill="#f5f7ff" ${line} d="M146 352C138 306 146 250 200 240C254 250 262 306 254 352C222 362 178 362 146 352Z"/><path fill="#f5f7ff" ${line} d="M150 270C120 280 104 304 112 328C120 342 142 336 146 318M250 270C280 280 296 304 288 328C280 342 258 336 254 318"/><path fill="#3b5bff" ${line} d="M170 282h60v40h-60z"/><circle cx="186" cy="302" r="7" fill="#d7ff3d"/><path stroke="#fff" stroke-width="6" stroke-linecap="round" d="M202 296h16M202 308h10"/>`,
    head: `<path fill="none" ${line} d="M254 66l28-26"/><circle cx="286" cy="36" r="11" fill="#d7ff3d" ${line}/><circle cx="200" cy="142" r="100" fill="#f5f7ff" ${line}/><path fill="#c9d2e6" ${line} d="M96 118h16v50H96c-12 0-12-50 0-50zM288 118h16c12 0 12 50 0 50h-16z"/><path fill="#1b2a7a" ${line} d="M130 142C130 96 154 84 200 84C246 84 270 96 270 142C270 190 246 204 200 204C154 204 130 190 130 142Z"/><path fill="#5f7bff" d="M144 130C146 106 162 98 188 97L158 152C148 150 144 142 144 130Z"/><circle cx="178" cy="146" r="9" fill="#d7ff3d"/><circle cx="226" cy="146" r="9" fill="#d7ff3d"/><path fill="none" stroke="#d7ff3d" stroke-width="7" stroke-linecap="round" d="M186 170c8 12 24 12 32 0"/>`,
  },
  mushroom: {
    neck: { x: 200, y: 204 },
    headHeight: 170,
    body: `<path fill="${INK}" ${line} d="M156 356h36v26h-48c0-14 4-22 12-26zM208 356h36c8 4 12 12 12 26h-48z"/><path fill="#ffe9c9" ${line} d="M152 188C146 240 134 300 144 350C172 366 228 366 256 350C266 300 254 240 248 188Z"/><path fill="none" ${line} d="M146 290C118 290 104 272 108 252M254 290C282 290 296 272 292 252"/><circle cx="176" cy="248" r="9" fill="${INK}"/><circle cx="224" cy="248" r="9" fill="${INK}"/><path fill="#ff4f6d" ${line} d="M184 270h32c0 24-32 24-32 0z"/><path fill="#ff9a8a" fill-opacity=".7" d="M150 266a11 7 0 1 0 22 0a11 7 0 1 0-22 0M228 266a11 7 0 1 0 22 0a11 7 0 1 0-22 0"/>`,
    head: `<path fill="#ff4f6d" ${line} d="M60 182C54 96 118 36 200 36C282 36 346 96 340 182C338 206 312 214 284 210C230 202 170 202 116 210C88 214 62 206 60 182Z"/><path fill="#fff" ${line} d="M152 76a27 25 0 1 0 54 0a27 25 0 1 0-54 0"/><path fill="#fff" ${line} d="M84 146a25 24 0 1 0 50 0a25 24 0 1 0-50 0M224 142a32 30 0 1 0 64 0a32 30 0 1 0-64 0"/><path fill="#fff" fill-opacity=".35" d="M250 60c30 12 52 34 62 62c-18-20-42-34-70-44z"/>`,
  },
  telly: {
    neck: { x: 200, y: 240 },
    headHeight: 196,
    body: `<path fill="${INK}" ${line} d="M156 352h34v30h-46c0-16 4-24 12-30zM210 352h34c8 6 12 14 12 30h-46z"/><path fill="#7a4dff" ${line} d="M142 356C134 300 150 252 200 244C250 252 266 300 258 356C224 366 176 366 142 356Z"/><path fill="#fff" ${line} d="M180 248h40l-20 44z"/><path fill="#d7ff3d" ${line} d="M194 262h12l8 44l-14 14l-14-14z"/><path fill="#7a4dff" ${line} d="M148 280C118 292 108 318 122 334C134 342 148 334 150 318M252 280C282 292 292 318 278 334C266 342 252 334 250 318"/>`,
    head: `<path fill="none" ${line} d="M200 80L158 30M200 80L246 26"/><circle cx="158" cy="30" r="8" fill="#ff4f6d" ${line}/><circle cx="246" cy="26" r="8" fill="#ff4f6d" ${line}/><path fill="#ff9a1f" ${line} d="M96 76H304C318 76 326 84 326 98V222C326 236 318 244 304 244H96C82 244 74 236 74 222V98C74 84 82 76 96 76Z"/><path fill="#b9f5e6" ${line} d="M106 102H246C256 102 262 108 262 118V202C262 212 256 218 246 218H106C96 218 92 212 92 202V118C92 108 96 102 106 102Z"/><path fill="none" ${line} d="M124 150l22-10l22 10M186 150l22-10l22 10"/><path fill="${INK}" d="M146 172h62c0 34-62 34-62 0z"/><path fill="#ff4f6d" d="M160 190c10-6 24-6 34 0c-8 8-26 8-34 0z"/><circle cx="294" cy="126" r="13" fill="#fff" ${line}/><circle cx="294" cy="166" r="13" fill="#d7ff3d" ${line}/><path stroke="${INK}" stroke-width="6" stroke-linecap="round" d="M284 200h20M284 214h20"/>`,
  },
};
