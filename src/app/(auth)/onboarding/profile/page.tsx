'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Camera, User, Phone, Briefcase, HandHelping, Users } from 'lucide-react';
import { toast } from 'sonner';
import type { UserRole } from '@/types';

export default function ProfilePage() {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [role, setRole] = useState<UserRole>('both');
  const [loading, setLoading] = useState(false);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      setAvatarUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      toast.error('Not authenticated');
      setLoading(false);
      return;
    }

    let uploadedAvatarUrl = avatarUrl;

    // Upload avatar if selected
    if (avatarFile) {
      const fileExt = avatarFile.name.split('.').pop();
      const filePath = `${user.id}/avatar.${fileExt}`;

      const { error: uploadError, data } = await supabase.storage
        .from('avatars')
        .upload(filePath, avatarFile, { upsert: true });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        toast.error('Failed to upload avatar');
      } else {
        const { data: { publicUrl } } = supabase.storage
          .from('avatars')
          .getPublicUrl(filePath);
        uploadedAvatarUrl = publicUrl;
      }
    }

    // Update user profile
    const { error } = await supabase
      .from('users')
      .update({
        full_name: fullName,
        phone,
        avatar_url: uploadedAvatarUrl,
        role,
        onboarding_completed: true,
      })
      .eq('id', user.id);

    if (error) {
      toast.error('Failed to update profile');
      setLoading(false);
      return;
    }

    toast.success('Profile updated!');
    router.push('/feed');
  };

  const roles: { value: UserRole; label: string; description: string; icon: React.ReactNode }[] = [
    {
      value: 'client',
      label: 'I need help',
      description: 'Post jobs and find Stewies',
      icon: <Briefcase className="w-5 h-5" />,
    },
    {
      value: 'stewie',
      label: 'I want to help',
      description: 'Find jobs and earn money',
      icon: <HandHelping className="w-5 h-5" />,
    },
    {
      value: 'both',
      label: 'Both',
      description: 'Post jobs and help others',
      icon: <Users className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background safe-top safe-bottom">
      {/* Progress indicator */}
      <div className="px-6 pt-6">
        <div className="flex gap-2">
          <div className="flex-1 h-1 bg-primary rounded-full" />
          <div className="flex-1 h-1 bg-primary rounded-full" />
          <div className="flex-1 h-1 bg-primary rounded-full" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-6 py-8">
        <h1 className="text-2xl font-bold text-foreground mb-2">Complete your profile</h1>
        <p className="text-muted-foreground mb-8">Tell us a bit about yourself</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Avatar */}
          <div className="flex justify-center">
            <div className="relative">
              <Avatar className="w-24 h-24">
                <AvatarImage src={avatarUrl || undefined} />
                <AvatarFallback className="bg-muted">
                  <User className="w-10 h-10 text-muted-foreground" />
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-8 h-8 bg-primary rounded-full flex items-center justify-center text-white shadow-lg"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>
          </div>

          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="fullName">Full Name</Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                id="fullName"
                placeholder="Your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="pl-10 h-12 rounded-xl"
                required
              />
            </div>
          </div>

          {/* Phone */}
          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number (optional)</Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                id="phone"
                type="tel"
                placeholder="+33 6 12 34 56 78"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="pl-10 h-12 rounded-xl"
              />
            </div>
          </div>

          {/* Role Selection */}
          <div className="space-y-3">
            <Label>How will you use Stewie?</Label>
            <div className="space-y-2">
              {roles.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRole(r.value)}
                  className={`w-full p-4 rounded-xl border-2 transition-all flex items-center gap-4 text-left ${
                    role === r.value
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                      role === r.value ? 'bg-primary text-white' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {r.icon}
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{r.label}</p>
                    <p className="text-sm text-muted-foreground">{r.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <Button type="submit" className="w-full h-14 text-base rounded-2xl" disabled={loading}>
            {loading ? 'Saving...' : 'Complete Setup'}
          </Button>
        </form>
      </div>
    </div>
  );
}
