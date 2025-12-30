'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { MapPin, Navigation } from 'lucide-react';
import { toast } from 'sonner';

export default function LocationPage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);

  const requestLocation = async () => {
    setLoading(true);

    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser');
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        // Get current user
        const { data: { user } } = await supabase.auth.getUser();

        if (user) {
          // Update user location in database
          const { error } = await supabase
            .from('users')
            .update({
              location: `POINT(${longitude} ${latitude})`,
            })
            .eq('id', user.id);

          if (error) {
            console.error('Error updating location:', error);
            toast.error('Failed to save location');
          }
        }

        // Store in localStorage for immediate use
        localStorage.setItem('userLocation', JSON.stringify({ lat: latitude, lng: longitude }));

        router.push('/onboarding/notifications');
      },
      (error) => {
        console.error('Geolocation error:', error);
        toast.error('Unable to get your location. Please enable location services.');
        setLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background safe-top safe-bottom">
      {/* Progress indicator */}
      <div className="px-6 pt-6">
        <div className="flex gap-2">
          <div className="flex-1 h-1 bg-primary rounded-full" />
          <div className="flex-1 h-1 bg-muted rounded-full" />
          <div className="flex-1 h-1 bg-muted rounded-full" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        {/* 3D Map Illustration */}
        <div className="w-48 h-48 mb-8 relative">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 rounded-3xl transform rotate-6" />
          <div className="absolute inset-0 bg-card rounded-3xl shadow-lg flex items-center justify-center">
            <div className="relative">
              <div className="w-24 h-24 bg-gradient-to-br from-green-100 to-blue-100 rounded-2xl flex items-center justify-center">
                <MapPin className="w-12 h-12 text-primary" />
              </div>
              <div className="absolute -top-2 -right-2 w-8 h-8 bg-primary rounded-full flex items-center justify-center shadow-lg">
                <Navigation className="w-4 h-4 text-white" />
              </div>
            </div>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-foreground text-center mb-3">
          Unlock your
          <br />
          <span className="text-primary">Neighborhood</span>
        </h1>

        <p className="text-muted-foreground text-center text-sm leading-relaxed max-w-xs mb-8">
          To connect you with the best Stewies and jobs around the corner, we need access to your location.
        </p>
      </div>

      {/* Actions */}
      <div className="px-6 pb-8 space-y-3">
        <Button
          onClick={requestLocation}
          className="w-full h-14 text-base font-medium rounded-2xl gap-2"
          disabled={loading}
        >
          <MapPin className="w-5 h-5" />
          {loading ? 'Getting location...' : 'Enable Location Services'}
        </Button>

        <p className="text-xs text-center text-muted-foreground">
          We only use your location to show relevant tasks nearby.
          <br />
          You can change this anytime in settings.
        </p>
      </div>
    </div>
  );
}
