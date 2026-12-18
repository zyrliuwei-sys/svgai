import { ArrowRight, Check, LockKeyhole, X } from 'lucide-react';

import { useSession } from '@/core/auth/client';
import { Link } from '@/core/i18n/navigation';
import { SVG_IMAGE_CREDITS } from '@/config/generation';
import { m } from '@/paraglide/messages.js';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

export type PaywallReason = 'plan' | 'credits' | 'top_up';

export function AnimationPaywall({
  reason,
  onClose,
}: {
  reason: PaywallReason | null;
  onClose: () => void;
}) {
  const { data: session } = useSession();
  return (
    <Dialog open={!!reason} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="svg-paywall" showCloseButton={false}>
        <DialogClose
          className="svg-paywall-close"
          aria-label={m['svgai.animate.paywall_close']()}
        >
          <X size={19} />
        </DialogClose>
        <div className="svg-paywall-symbol">
          <LockKeyhole size={25} aria-hidden="true" />
        </div>
        <DialogTitle>
          {reason === 'plan'
            ? m['svgai.animate.paywall_title']()
            : m['svgai.animate.paywall_credits_title']()}
        </DialogTitle>
        <DialogDescription>
          {reason === 'plan'
            ? m['svgai.animate.paywall_text']()
            : reason === 'top_up'
              ? m['svgai.animate.paywall_top_up_text']()
              : m['svgai.animate.paywall_credits_text']({
                  credits: SVG_IMAGE_CREDITS,
                })}
        </DialogDescription>
        <ul>
          <li>
            <Check size={15} aria-hidden="true" />
            {m['svgai.animate.paywall_draw']()}
          </li>
          <li>
            <Check size={15} aria-hidden="true" />
            {m['svgai.animate.paywall_save']()}
          </li>
        </ul>
        <Link
          className="svg-paywall-cta"
          href="/pricing#pricing"
          target="_blank"
          onClick={onClose}
        >
          {m['svgai.animate.paywall_cta']()}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        {!session?.user && (
          <Link
            className="svg-paywall-back va-paywall-sign-in"
            href="/sign-in?callbackUrl=/make-a-vector-animation"
          >
            {m['svgai.animate.paywall_sign_in']()}
          </Link>
        )}
      </DialogContent>
    </Dialog>
  );
}
