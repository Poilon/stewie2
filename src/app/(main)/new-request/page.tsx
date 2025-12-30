'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card } from '@/components/ui/card';
import {
  X,
  Camera,
  MapPin,
  Plus,
  Trash2,
  Leaf,
  Sparkles,
  Truck,
  PawPrint,
  Wrench,
  Scissors,
  Package,
  Laptop,
  BookOpen,
  HelpCircle,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Category } from '@/types';
import { RADIUS_OPTIONS, DEFAULT_RADIUS_KM } from '@/types';

const iconMap: Record<string, React.ElementType> = {
  Leaf,
  Sparkles,
  Truck,
  PawPrint,
  Wrench,
  Scissors,
  Package,
  Laptop,
  BookOpen,
  HelpCircle,
};

export default function NewRequestPage() {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>([]);
  const [radius, setRadius] = useState(DEFAULT_RADIUS_KM);
  const [equipmentProvided, setEquipmentProvided] = useState(false);
  const [estimatedDuration, setEstimatedDuration] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    // Fetch categories
    const fetchCategories = async () => {
      const { data } = await supabase.from('categories').select('*').order('name');
      if (data) setCategories(data);
    };

    // Get user location
    const stored = localStorage.getItem('userLocation');
    if (stored) {
      setUserLocation(JSON.parse(stored));
    }

    fetchCategories();
  }, [supabase]);

  const handlePhotoAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const newPhotos = Array.from(files).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));

    setPhotos((prev) => [...prev, ...newPhotos].slice(0, 5)); // Max 5 photos
  };

  const handlePhotoRemove = (index: number) => {
    setPhotos((prev) => {
      const newPhotos = [...prev];
      URL.revokeObjectURL(newPhotos[index].preview);
      newPhotos.splice(index, 1);
      return newPhotos;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!userLocation) {
      toast.error('Location is required. Please enable location services.');
      return;
    }

    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      toast.error('Please sign in to create a request');
      router.push('/login');
      return;
    }

    // Upload photos
    const uploadedUrls: string[] = [];

    for (const photo of photos) {
      const fileExt = photo.file.name.split('.').pop();
      const filePath = `${user.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('request-photos')
        .upload(filePath, photo.file);

      if (!uploadError) {
        const { data: { publicUrl } } = supabase.storage
          .from('request-photos')
          .getPublicUrl(filePath);
        uploadedUrls.push(publicUrl);
      }
    }

    // Create request
    const { error } = await supabase.from('requests').insert({
      user_id: user.id,
      title,
      description,
      category_id: categoryId,
      photos: uploadedUrls,
      location: `POINT(${userLocation.lng} ${userLocation.lat})`,
      radius_km: radius,
      equipment_provided: equipmentProvided,
      estimated_duration: estimatedDuration || null,
    });

    if (error) {
      toast.error('Failed to create request');
      console.error(error);
      setLoading(false);
      return;
    }

    toast.success('Request posted successfully!');
    router.push('/my-jobs');
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-background border-b border-border">
        <div className="flex items-center justify-between px-4 h-14">
          <button
            onClick={() => router.back()}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted"
          >
            <X className="w-5 h-5" />
          </button>
          <h1 className="font-semibold">New Request</h1>
          <div className="w-10" />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-6">
        {/* THE BASICS */}
        <section>
          <p className="text-xs font-semibold text-primary uppercase tracking-wide mb-3">
            THE BASICS
          </p>
          <Input
            placeholder="e.g., Mow my lawn"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-12 rounded-xl"
            required
          />
        </section>

        {/* DETAILS */}
        <section className="space-y-4">
          <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
            Details
          </p>

          {/* Category */}
          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={categoryId} onValueChange={setCategoryId} required>
              <SelectTrigger className="h-12 rounded-xl">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => {
                  const Icon = iconMap[category.icon] || HelpCircle;
                  return (
                    <SelectItem key={category.id} value={category.id}>
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4" style={{ color: category.color }} />
                        {category.name}
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              placeholder="Describe the job in detail. Include what tools you have and when you need it done."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-32 rounded-xl resize-none"
              maxLength={500}
              required
            />
            <p className="text-xs text-muted-foreground text-right">{description.length}/500</p>
          </div>
        </section>

        {/* PHOTOS */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
              Photos
            </p>
            <span className="text-xs text-muted-foreground">Optional</span>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2">
            {/* Add photo button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-20 h-20 border-2 border-dashed border-primary/50 rounded-xl flex flex-col items-center justify-center text-primary hover:bg-primary/5 transition-colors flex-shrink-0"
            >
              <Camera className="w-5 h-5 mb-1" />
              <span className="text-xs">Add Photo</span>
            </button>

            {/* Photo previews */}
            {photos.map((photo, index) => (
              <div key={index} className="relative w-20 h-20 flex-shrink-0">
                <img
                  src={photo.preview}
                  alt={`Preview ${index + 1}`}
                  className="w-full h-full object-cover rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => handlePhotoRemove(index)}
                  className="absolute -top-2 -right-2 w-6 h-6 bg-destructive rounded-full flex items-center justify-center text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            {/* Placeholder */}
            {photos.length === 0 && (
              <div className="w-20 h-20 bg-muted rounded-xl flex items-center justify-center flex-shrink-0">
                <div className="w-6 h-6 bg-muted-foreground/20 rounded" />
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handlePhotoAdd}
          />
        </section>

        {/* LOCATION */}
        <section className="space-y-4">
          <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
            Location
          </p>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium">Current Location</p>
                  <p className="text-sm text-muted-foreground">Searching nearby helpers</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-2xl font-bold text-primary">{radius}</span>
                <span className="text-sm text-muted-foreground ml-1">km</span>
              </div>
            </div>

            <Slider
              value={[radius]}
              onValueChange={([value]) => setRadius(value)}
              min={10}
              max={50}
              step={10}
              className="mb-2"
            />

            <div className="flex justify-between text-xs text-muted-foreground">
              <span>10km</span>
              <span>25km</span>
              <span>50km</span>
            </div>
          </Card>
        </section>

        {/* Submit */}
        <Button type="submit" className="w-full h-14 text-base rounded-2xl" disabled={loading}>
          {loading ? 'Posting...' : 'Post my request'}
          <ArrowRight className="w-5 h-5 ml-2" />
        </Button>
      </form>
    </div>
  );
}
