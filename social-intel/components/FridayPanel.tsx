"use client";

import { useState } from "react";
import { X, Search, Loader2, MapPin, Star, RefreshCw, Sparkles } from "lucide-react";

interface Restaurant {
  name: string;
  rating: number;
  reviews: number;
  priceLevel: string;
  address: string;
  category?: string;
}

interface FridayPanelProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  chatType: "dm" | "group";
  groupId?: string;
  memberIds?: string[];
  onSearch?: (cuisine: string) => void;
}

export default function FridayPanel({
  isOpen,
  onClose,
  userId,
  chatType,
  groupId,
  memberIds,
  onSearch,
}: FridayPanelProps) {
  const [cuisine, setCuisine] = useState("");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = async (searchCuisine?: string) => {
    const query = searchCuisine || cuisine;
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    setRestaurants([]);

    // Trigger parent search (adds to chat)
    if (onSearch) {
      onSearch(query);
    }

    try {
      const res = await fetch("/api/friday/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cuisine: query,
          limit: 5,
          userId,
          chatType,
          groupId,
          memberIds,
        }),
      });

      const data = await res.json();

      if (data.success) {
        setRestaurants(data.restaurants || []);
      } else {
        setError(data.error || "Search failed");
      }
    } catch (err) {
      setError("Failed to connect");
    }

    setLoading(false);
  };

  if (!isOpen) return null;

  return (
    <div className="w-80 bg-gradient-to-b from-slate-900 to-slate-950 border-l border-slate-800/50 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-slate-800/50 bg-slate-900/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-lg shadow-lg shadow-purple-500/20">
              🤖
            </div>
            <div>
              <h3 className="font-semibold text-white flex items-center gap-1">
                Friday <Sparkles className="w-3 h-3 text-violet-400" />
              </h3>
              <p className="text-xs text-slate-500">AI Restaurant Finder</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-lg transition"
          >
            <X size={18} className="text-slate-400" />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="p-4 border-b border-slate-800/50">
        <div className="flex gap-2">
          <input
            type="text"
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            placeholder="Type a cuisine..."
            className="flex-1 bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20 transition"
            onKeyDown={(e) => e.key === "Enter" && search()}
          />
          <button
            onClick={() => search()}
            disabled={loading || !cuisine.trim()}
            className="px-4 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:from-slate-700 disabled:to-slate-700 rounded-xl transition shadow-lg shadow-violet-500/20 disabled:shadow-none"
          >
            {loading ? (
              <Loader2 size={18} className="animate-spin text-white" />
            ) : (
              <Search size={18} className="text-white" />
            )}
          </button>
        </div>

        {/* Quick buttons */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {["Italian", "Japanese", "Mexican", "Indian", "Thai", "Chinese", "Korean", "Vietnamese"].map((c) => (
            <button
              key={c}
              onClick={() => {
                setCuisine(c);
                search(c);
              }}
              className="text-xs px-3 py-1.5 bg-slate-800/50 hover:bg-violet-500/20 hover:text-violet-300 border border-slate-700/50 hover:border-violet-500/30 rounded-lg text-slate-400 transition"
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading && (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl bg-violet-500/10 flex items-center justify-center mx-auto mb-4">
              <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
            </div>
            <p className="text-violet-300 font-medium">Searching...</p>
            <p className="text-slate-600 text-xs mt-1">Finding the best spots in SF</p>
          </div>
        )}

        {error && !loading && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
            <p className="text-red-400 text-sm">{error}</p>
            <button
              onClick={() => search()}
              className="mt-2 text-xs text-red-300 flex items-center gap-1 hover:text-red-200"
            >
              <RefreshCw size={12} /> Retry
            </button>
          </div>
        )}

        {!loading && !error && restaurants.length > 0 && (
          <div className="space-y-2">
            {restaurants.map((r, i) => (
              <div
                key={i}
                className="p-3 bg-slate-800/30 hover:bg-slate-800/50 border border-slate-700/30 rounded-xl transition group"
              >
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-white text-sm truncate">{r.name}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      <Star size={12} className="text-yellow-500 fill-yellow-500" />
                      <span className="text-yellow-500 text-xs">{r.rating || "N/A"}</span>
                      <span className="text-green-400 text-xs">{r.priceLevel}</span>
                    </div>
                    {r.address && (
                      <div className="flex items-center gap-1 mt-1">
                        <MapPin size={10} className="text-slate-500" />
                        <span className="text-xs text-slate-500 truncate">{r.address}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && restaurants.length === 0 && (
          <div className="text-center py-8">
            <div className="w-16 h-16 rounded-2xl bg-slate-800/50 flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-slate-600" />
            </div>
            <p className="text-slate-400 font-medium">Find restaurants</p>
            <p className="text-slate-600 text-xs mt-1">
              Type a cuisine or pick from quick options
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-slate-800/50 bg-slate-900/30">
        <p className="text-xs text-slate-600 text-center">
          📍 San Francisco • Powered by Browser Use
        </p>
      </div>
    </div>
  );
}