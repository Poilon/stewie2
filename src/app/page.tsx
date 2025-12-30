'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { MapPin } from 'lucide-react';

export default function WelcomePage() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex flex-col bg-background safe-top safe-bottom">
      {/* Logo */}
      <div className="pt-12 flex justify-center">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <MapPin className="w-5 h-5 text-primary" />
          </div>
          <span className="text-xl font-semibold text-foreground">STEWIE</span>
        </div>
      </div>

      {/* Illustration */}
      <div className="flex-1 flex items-center justify-center px-8">
        <div className="w-full max-w-sm">
          <svg
            viewBox="0 0 400 300"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-auto"
          >
            {/* Background elements */}
            <ellipse cx="200" cy="280" rx="150" ry="20" fill="#E0F2FE" />

            {/* Plant/tree */}
            <path
              d="M280 280 L280 200 Q280 180 300 180 Q320 180 320 200 Q340 190 350 210 Q360 230 340 240 L340 280"
              fill="#86EFAC"
            />
            <path
              d="M290 280 L290 220 Q290 210 300 200 Q310 210 310 220 L310 280"
              fill="#22C55E"
            />

            {/* Person 1 - Client */}
            <circle cx="120" cy="140" r="25" fill="#FED7AA" />
            <path
              d="M95 280 L95 200 Q95 180 120 180 Q145 180 145 200 L145 280"
              fill="#3B82F6"
            />
            <ellipse cx="120" cy="135" rx="20" ry="18" fill="#FED7AA" />
            <path
              d="M100 125 Q120 110 140 125"
              stroke="#92400E"
              strokeWidth="8"
              strokeLinecap="round"
              fill="none"
            />

            {/* Person 2 - Stewie */}
            <circle cx="200" cy="150" r="25" fill="#FED7AA" />
            <path
              d="M175 280 L175 210 Q175 190 200 190 Q225 190 225 210 L225 280"
              fill="#14B8A6"
            />
            <ellipse cx="200" cy="145" rx="20" ry="18" fill="#FED7AA" />
            <path
              d="M180 135 Q200 120 220 135"
              stroke="#1C1917"
              strokeWidth="8"
              strokeLinecap="round"
              fill="none"
            />

            {/* Tool/equipment */}
            <rect x="230" y="220" width="8" height="60" fill="#6B7280" rx="2" />
            <rect x="220" y="210" width="28" height="15" fill="#9CA3AF" rx="3" />

            {/* Connection lines */}
            <path
              d="M145 180 Q160 160 175 180"
              stroke="#22D3EE"
              strokeWidth="3"
              strokeDasharray="5,5"
              fill="none"
            />

            {/* Stars/sparkles */}
            <circle cx="160" cy="120" r="4" fill="#FCD34D" />
            <circle cx="240" cy="130" r="3" fill="#FCD34D" />
            <circle cx="180" cy="100" r="2" fill="#FCD34D" />
          </svg>
        </div>
      </div>

      {/* Content */}
      <div className="px-6 pb-8">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-foreground mb-3">
            Community Help,
            <br />
            Simplified
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Connect with trusted &apos;Stewies&apos; in your area for quick jobs, or earn
            cash by lending a hand.
          </p>
        </div>

        {/* CTA Buttons */}
        <div className="space-y-3">
          <Button
            onClick={() => router.push('/signup')}
            className="w-full h-14 text-base font-medium rounded-2xl"
          >
            GET STARTED
          </Button>
          <button
            onClick={() => router.push('/login')}
            className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Already have an account? <span className="text-primary font-medium">Log In</span>
          </button>
        </div>
      </div>
    </div>
  );
}
