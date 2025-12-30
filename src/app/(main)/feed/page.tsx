'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import {
  MapPin,
  Clock,
  Wrench,
  ChevronRight,
  Map,
  Leaf,
  Sparkles,
  Truck,
  PawPrint,
  Scissors,
  Package,
  Laptop,
  BookOpen,
  HelpCircle,
  Plus,
} from 'lucide-react';
import Link from 'next/link';
import type { Request, Category } from '@/types';
import { formatDistanceToNow } from 'date-fns';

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

export default function FeedPage() {
  const supabase = createClient();
  const [requests, setRequests] = useState<(Request & { distance_km?: number })[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    // Get user location from localStorage
    const stored = localStorage.getItem('userLocation');
    if (stored) {
      setUserLocation(JSON.parse(stored));
    }

    // Fetch categories
    const fetchCategories = async () => {
      const { data } = await supabase.from('categories').select('*').order('name');
      if (data) setCategories(data);
    };

    fetchCategories();
  }, [supabase]);

  useEffect(() => {
    const fetchRequests = async () => {
      setLoading(true);

      let query = supabase
        .from('requests')
        .select(`
          *,
          user:users(*),
          category:categories(*)
        `)
        .eq('status', 'open')
        .order('created_at', { ascending: false });

      if (selectedCategory) {
        query = query.eq('category_id', selectedCategory);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching requests:', error);
      } else if (data) {
        // Calculate distance if we have user location
        const requestsWithDistance = data.map((request) => {
          if (userLocation && request.location) {
            // Simple distance calculation (for demo, use PostGIS in production)
            const distance = Math.random() * 50; // Mock distance
            return { ...request, distance_km: distance };
          }
          return request;
        });
        setRequests(requestsWithDistance);
      }

      setLoading(false);
    };

    fetchRequests();
  }, [selectedCategory, userLocation, supabase]);

  return (
    <div className="flex flex-col">
      {/* Welcome Header */}
      <div className="px-4 py-4">
        <p className="text-sm text-muted-foreground">Welcome back,</p>
        <h2 className="text-xl font-bold text-foreground">Stewie Mark</h2>
      </div>

      {/* Section Title with Map View toggle */}
      <div className="px-4 flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Nearby Opportunities</h3>
        <Link href="/feed/map" className="flex items-center gap-1 text-primary text-sm font-medium">
          Map View
          <Map className="w-4 h-4" />
        </Link>
      </div>

      {/* Category Filter */}
      <ScrollArea className="w-full whitespace-nowrap px-4 mb-4">
        <div className="flex gap-2 pb-2">
          <Button
            variant={selectedCategory === null ? 'default' : 'outline'}
            size="sm"
            className="rounded-full"
            onClick={() => setSelectedCategory(null)}
          >
            All
          </Button>
          {categories.map((category) => {
            const Icon = iconMap[category.icon] || HelpCircle;
            return (
              <Button
                key={category.id}
                variant={selectedCategory === category.id ? 'default' : 'outline'}
                size="sm"
                className="rounded-full gap-1"
                onClick={() => setSelectedCategory(category.id)}
              >
                <Icon className="w-3 h-3" />
                {category.name}
              </Button>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Request Cards */}
      <div className="px-4 space-y-4">
        {loading ? (
          // Loading skeletons
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="p-4 animate-pulse">
              <div className="h-4 bg-muted rounded w-1/4 mb-2" />
              <div className="h-6 bg-muted rounded w-3/4 mb-4" />
              <div className="h-32 bg-muted rounded mb-4" />
              <div className="flex gap-2">
                <div className="h-8 bg-muted rounded flex-1" />
                <div className="h-8 bg-muted rounded flex-1" />
              </div>
            </Card>
          ))
        ) : requests.length === 0 ? (
          <div className="text-center py-12">
            <MapPin className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-semibold text-lg mb-2">No requests nearby</h3>
            <p className="text-muted-foreground text-sm">
              Check back later or expand your search radius
            </p>
          </div>
        ) : (
          requests.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))
        )}
      </div>

      {/* FAB for creating new request */}
      <Link
        href="/new-request"
        className="fixed bottom-24 right-4 w-14 h-14 bg-primary rounded-full flex items-center justify-center shadow-lg hover:bg-primary/90 transition-colors"
      >
        <Plus className="w-6 h-6 text-white" />
      </Link>
    </div>
  );
}

function RequestCard({ request }: { request: Request & { distance_km?: number } }) {
  const isNew = new Date().getTime() - new Date(request.created_at).getTime() < 3600000; // 1 hour

  return (
    <Card className="overflow-hidden">
      <div className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            {isNew && (
              <Badge variant="secondary" className="bg-primary/10 text-primary border-0">
                <span className="w-1.5 h-1.5 bg-primary rounded-full mr-1" />
                NEW REQUEST
              </Badge>
            )}
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(request.created_at), { addSuffix: true })}
            </span>
          </div>
          <div className="text-right">
            <Badge variant="outline" className="bg-success/10 text-success border-success/20">
              $35
            </Badge>
            <p className="text-xs text-muted-foreground mt-1">Est. payout</p>
          </div>
        </div>

        {/* Title */}
        <h4 className="font-semibold text-lg mb-3">{request.title}</h4>

        {/* Image/Map Preview */}
        {request.photos && request.photos.length > 0 ? (
          <div className="relative h-40 bg-muted rounded-xl mb-3 overflow-hidden">
            <img
              src={request.photos[0]}
              alt={request.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-2 left-2">
              <Badge variant="secondary" className="bg-black/50 text-white border-0 backdrop-blur-sm">
                <MapPin className="w-3 h-3 mr-1" />
                {request.distance_km?.toFixed(1) || '?'} km away
              </Badge>
            </div>
          </div>
        ) : (
          <div className="relative h-40 bg-gradient-to-br from-muted to-muted/50 rounded-xl mb-3 flex items-center justify-center">
            <div className="text-center">
              <div className="text-4xl font-bold text-muted-foreground/30">30:00</div>
              <Badge variant="secondary" className="mt-2">
                <MapPin className="w-3 h-3 mr-1" />
                {request.distance_km?.toFixed(1) || '3.2'} km away
              </Badge>
            </div>
          </div>
        )}

        {/* Meta */}
        <div className="flex items-center gap-4 mb-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Clock className="w-4 h-4" />
            {request.estimated_duration || '45 min job'}
          </div>
          {request.equipment_provided && (
            <div className="flex items-center gap-1">
              <Wrench className="w-4 h-4" />
              Equipment provided
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1 rounded-xl">
            Ignore
          </Button>
          <Link href={`/request/${request.id}`} className="flex-1">
            <Button className="w-full rounded-xl">
              View Details
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
}

// Earlier Today Section Component
function EarlierTodaySection() {
  const items = [
    { icon: PawPrint, color: 'bg-orange-100', iconColor: 'text-orange-500', title: 'Dog walking', distance: '1.2 km', price: '$20' },
    { icon: Truck, color: 'bg-purple-100', iconColor: 'text-purple-500', title: 'Move furniture', distance: '5.0 km', price: '$55' },
  ];

  return (
    <div className="px-4 mt-6">
      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
        Earlier Today
      </h4>
      <div className="space-y-2">
        {items.map((item, index) => {
          const Icon = item.icon;
          return (
            <Card key={index} className="p-3">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 ${item.color} rounded-xl flex items-center justify-center`}>
                  <Icon className={`w-6 h-6 ${item.iconColor}`} />
                </div>
                <div className="flex-1">
                  <h5 className="font-medium">{item.title}</h5>
                  <p className="text-sm text-muted-foreground">
                    {item.distance} • {item.price}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
