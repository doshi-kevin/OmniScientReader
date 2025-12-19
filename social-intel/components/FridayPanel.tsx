"use client";

import { useState, useEffect } from "react";
import { X, Search, Loader2, MapPin, Star, DollarSign, ExternalLink } from "lucide-react";

interface Restaurant {
  name: string;
  rating: number;
  reviews: number;
  priceLevel: string;
  address: string;
  cuisine: string;
  url?: string;
}

interface FridayPanelProps {
  isOpen: boolean;
  onClose: () => void;
  searchQuery?: string;
  cuisine?: string;
  userId: string;
  chatType: "dm" | "group";
  groupId?: string;
  memberIds?: string[];
}

export default function FridayPanel({
  isOpen,
  onClose,
  searchQuery,
  cuisine,
  userId,
  chatType,
  groupId,
  memberIds,
}: FridayPanelProps) {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [constraints, setConstraints] = useState<{ dislikes: string[]; allergies: string[] }>({
    dislikes: [],
    allergies: [],
  });

  useEffect(() => {
    if (isOpen && (searchQuery || cuisine)) {
      searchRestaurants();
    }
  }, [isOpen, searchQuery, cuisine]);

  const searchRestaurants = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/friday/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: searchQuery,
          cuisine,
          userId,
          chatType,
          groupId,
          memberIds,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setRestaurants(data.restaurants);
        setConstraints(data.constraints);
      } else {
        setError(data.error || "Search failed");
      }
    } catch (err) {
      setError("Failed to search restaurants");
    }

    setLoading(false);
  };

  if (!isOpen) return null;

  return (
    <div className="w-80 bg-zinc-900 border-l border-zinc-800 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <span className="text-sm">🤖</span>
          </div>
          <div>
            <h3 className="font-semibold text-white">Friday</h3>
            <p className="text-xs text-zinc-500">AI Assistant</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-zinc-800 rounded transition"
        >
          <X size={18} className="text-zinc-400" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Constraints */}
        {(constraints.allergies.length > 0 || constraints.dislikes.length > 0) && (
          <div className="mb-4 p-3 bg-zinc-800/50 rounded-lg">
            <p className="text-xs text-zinc-400 mb-2">Filtering based on:</p>
            {constraints.allergies.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-1">
                {constraints.allergies.slice(0, 3).map((a, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 bg-red-900/50 text-red-300 rounded">
                    🚫 {a.slice(0, 30)}
                  </span>
                ))}
              </div>
            )}
            {constraints.dislikes.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {constraints.dislikes.slice(0, 3).map((d, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 bg-orange-900/50 text-orange-300 rounded">
                    👎 {d.slice(0, 30)}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-3" />
            <p className="text-zinc-400 text-sm">Searching restaurants in SF...</p>
            <p className="text-zinc-600 text-xs mt-1">This may take a moment</p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="p-4 bg-red-900/20 border border-red-800 rounded-lg">
            <p className="text-red-400 text-sm">{error}</p>
            <button
              onClick={searchRestaurants}
              className="mt-2 text-xs text-red-300 hover:text-red-200"
            >
              Try again
            </button>
          </div>
        )}

        {/* Results */}
        {!loading && restaurants.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs text-zinc-500">
              Found {restaurants.length} restaurants in San Francisco
            </p>
            {restaurants.map((r, i) => (
              <RestaurantCard key={i} restaurant={r} rank={i + 1} />
            ))}
          </div>
        )}

        {/* No results */}
        {!loading && !error && restaurants.length === 0 && (
          <div className="text-center py-8">
            <Search className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500 text-sm">
              Ask me to find restaurants!
            </p>
            <p className="text-zinc-600 text-xs mt-1">
              "Hey Friday, find Italian restaurants"
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-zinc-800">
        <p className="text-xs text-zinc-600 text-center">
          📍 San Francisco • Powered by Browser Use
        </p>
      </div>
    </div>
  );
}

function RestaurantCard({ restaurant, rank }: { restaurant: Restaurant; rank: number }) {
  return (
    <div className="bg-zinc-800 rounded-lg p-3 hover:bg-zinc-750 transition">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
          {rank}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-white truncate">{restaurant.name}</h4>

          <div className="flex items-center gap-2 mt-1">
            <div className="flex items-center gap-1">
              <Star size={12} className="text-yellow-500 fill-yellow-500" />
              <span className="text-sm text-yellow-500">{restaurant.rating}</span>
            </div>
            <span className="text-zinc-600 text-xs">({restaurant.reviews})</span>
            <span className="text-green-500 text-sm">{restaurant.priceLevel}</span>
          </div>

          {restaurant.address && (
            <div className="flex items-center gap-1 mt-1">
              <MapPin size={12} className="text-zinc-500" />
              <span className="text-xs text-zinc-500 truncate">
                {restaurant.address}
              </span>
            </div>
          )}

          {restaurant.url && (
            <a
              href={restaurant.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 mt-2 text-xs text-blue-400 hover:text-blue-300"
            >
              View <ExternalLink size={10} />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
