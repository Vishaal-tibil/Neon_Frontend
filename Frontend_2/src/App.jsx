import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, Filter, Heart, X, Calendar, MapPin, Users, Sparkles, Flame, Clock, ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix Leaflet default marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const API_URL = 'http://localhost:5000/api/metadata';
const POSTS_PER_PAGE = 50;

const FashionApp = () => {
  const [allPosts, setAllPosts] = useState([]);
  const [displayedPosts, setDisplayedPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState('inspire');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);
  const [quickFilter, setQuickFilter] = useState('all');
  const [pageNumber, setPageNumber] = useState(1);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const observerTarget = useRef(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await fetch(API_URL);
      if (!response.ok) throw new Error('Failed to load data');
      const data = await response.json();
      setAllPosts(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getFollowerBadge = (followersCount) => {
    if (!followersCount || followersCount === 0) return null;
    const sortedFollowers = [...allPosts]
      .map(p => p.followersCount)
      .filter(f => f > 0)
      .sort((a, b) => b - a);
    const rank = sortedFollowers.indexOf(followersCount) + 1;
    const percentile = (rank / sortedFollowers.length) * 100;
    if (percentile <= 1) return { label: 'Top 1%', color: 'from-yellow-400 to-yellow-600', icon: '👑' };
    if (percentile <= 5) return { label: 'Top 5%', color: 'from-gray-300 to-gray-500', icon: '⭐' };
    if (percentile <= 10) return { label: 'Top 10%', color: 'from-orange-400 to-orange-600', icon: '🔥' };
    if (percentile <= 20) return { label: 'Top 20%', color: 'from-blue-400 to-blue-600', icon: '✨' };
    return null;
  };

  const getFilteredPosts = useCallback(() => {
    let filtered = [...allPosts];

    if (searchQuery) {
      filtered = filtered.filter(post => {
        const caption = post.caption?.toLowerCase() || '';
        const hashtags = post.hashtags?.join(' ').toLowerCase() || '';
        const location = post.locationName?.toLowerCase() || '';
        return caption.includes(searchQuery.toLowerCase()) || 
               hashtags.includes(searchQuery.toLowerCase()) ||
               location.includes(searchQuery.toLowerCase());
      });
    }

    if (quickFilter === 'top') {
      filtered = filtered.filter(post => {
        const badge = getFollowerBadge(post.followersCount);
        return badge && ['Top 1%', 'Top 5%'].includes(badge.label);
      });
    } else if (quickFilter === 'liked') {
      filtered = filtered.filter(post => post.likesCount > 1000);
      filtered.sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0));
    } else if (quickFilter === 'recent') {
      filtered = filtered.filter(post => post.timestamp);
      filtered.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }

    if (quickFilter !== 'liked' && quickFilter !== 'recent') {
      filtered.sort((a, b) => (b.followersCount || 0) - (a.followersCount || 0));
    }

    return filtered;
  }, [allPosts, searchQuery, quickFilter]);

  // FIXED: Better infinite scroll implementation
  useEffect(() => {
    const filtered = getFilteredPosts();
    setDisplayedPosts(filtered.slice(0, pageNumber * POSTS_PER_PAGE));
  }, [getFilteredPosts, pageNumber]);

  // FIXED: Improved intersection observer
  useEffect(() => {
    const currentObserverTarget = observerTarget.current;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && !loadingMore) {
          const filtered = getFilteredPosts();
          if (displayedPosts.length < filtered.length) {
            setLoadingMore(true);
            // Use requestAnimationFrame for better performance
            requestAnimationFrame(() => {
              setPageNumber(prev => prev + 1);
              setLoadingMore(false);
            });
          }
        }
      },
      { 
        threshold: 0.1,
        rootMargin: '100px' // Start loading before reaching the bottom
      }
    );

    if (currentObserverTarget) {
      observer.observe(currentObserverTarget);
    }

    return () => {
      if (currentObserverTarget) {
        observer.unobserve(currentObserverTarget);
      }
    };
  }, [displayedPosts.length, getFilteredPosts, loadingMore]);

  const formatNumber = (num) => {
    if (!num || num === -1) return 'N/A';
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Unknown date';
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getLocationData = () => {
    const locationMap = {};
    allPosts.forEach(post => {
      if (post.locationName) {
        if (!locationMap[post.locationName]) {
          locationMap[post.locationName] = [];
        }
        locationMap[post.locationName].push(post);
      }
    });
    Object.keys(locationMap).forEach(loc => {
      locationMap[loc].sort((a, b) => (b.followersCount || 0) - (a.followersCount || 0));
    });
    return Object.entries(locationMap).sort((a, b) => b[1].length - a[1].length);
  };

  const getCoordinates = (locationName) => {
    const coords = {
      'Dubai, United Arab Emirates': [25.2048, 55.2708],
      'Abu Dhabi': [24.4539, 54.3773],
      'Venice, Italy': [45.4408, 12.3155],
      'Paris': [48.8566, 2.3522],
      'London': [51.5074, -0.1278],
      'New York': [40.7128, -74.0060],
      'Tokyo': [35.6762, 139.6503],
      'Milan': [45.4642, 9.1900],
      'Los Angeles': [34.0522, -118.2437],
      'Miami': [25.7617, -80.1918],
    };
    for (const [key, value] of Object.entries(coords)) {
      if (locationName.includes(key) || key.includes(locationName)) {
        return value;
      }
    }
    return null;
  };

  const ImageModal = ({ post, onClose, onNext, onPrev }) => {
    if (!post) return null;
    const badge = getFollowerBadge(post.followersCount);

    return (
      <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center" onClick={onClose}>
        <button onClick={onPrev} className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-gray-800/80 hover:bg-gray-700 rounded-full flex items-center justify-center z-10 transition">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <button onClick={onNext} className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-gray-800/80 hover:bg-gray-700 rounded-full flex items-center justify-center z-10 transition">
          <ChevronRight className="w-6 h-6" />
        </button>
        
        <div className="bg-gray-900 rounded-2xl max-w-7xl w-full max-h-[95vh] overflow-hidden mx-4 shadow-2xl" onClick={e => e.stopPropagation()}>
          <div className="flex flex-col lg:flex-row h-full max-h-[95vh]">
            <div className="lg:w-2/3 bg-black flex items-center justify-center p-4 lg:p-8 relative group">
              <img src={post.imageUrl} alt="Fashion post" className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl" 
                onError={(e) => e.target.src = 'https://via.placeholder.com/600x800/1a1a1a/666?text=Image+Not+Found'} />
            </div>

            <div className="lg:w-1/3 p-6 lg:p-8 space-y-4 overflow-y-auto">
              <div className="flex justify-between items-start">
                <h3 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">Post Details</h3>
                <button onClick={onClose} className="text-gray-400 hover:text-white transition p-2 hover:bg-gray-800 rounded-full">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-purple-900/30 to-pink-900/30 rounded-xl border border-purple-500/20">
                  <Users className="w-6 h-6 text-purple-400" />
                  <div>
                    <p className="text-sm text-gray-400">Followers</p>
                    <p className="text-xl font-bold text-white">{formatNumber(post.followersCount)}</p>
                  </div>
                </div>
                {badge && (
                  <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold bg-gradient-to-r ${badge.color} text-white shadow-lg`}>
                    <span className="text-lg">{badge.icon}</span>
                    {badge.label}
                  </div>
                )}
              </div>

              {post.likesCount !== -1 && (
                <div className="flex items-center gap-3 p-4 bg-gray-800/50 rounded-xl">
                  <Heart className="w-5 h-5 text-red-500" fill="currentColor" />
                  <div>
                    <p className="text-sm text-gray-400">Likes</p>
                    <p className="font-semibold text-white">{formatNumber(post.likesCount)}</p>
                  </div>
                </div>
              )}

              {post.timestamp && (
                <div className="flex items-center gap-3 p-4 bg-gray-800/50 rounded-xl">
                  <Calendar className="w-5 h-5 text-blue-400" />
                  <div>
                    <p className="text-sm text-gray-400">Posted</p>
                    <p className="font-semibold text-white">{formatDate(post.timestamp)}</p>
                  </div>
                </div>
              )}

              {post.locationName && (
                <div className="flex items-center gap-3 p-4 bg-gray-800/50 rounded-xl">
                  <MapPin className="w-5 h-5 text-green-400" />
                  <div>
                    <p className="text-sm text-gray-400">Location</p>
                    <p className="font-semibold text-white">{post.locationName}</p>
                  </div>
                </div>
              )}

              {post.hashtags && post.hashtags.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm text-gray-400 font-medium">Hashtags</p>
                  <div className="flex flex-wrap gap-2">
                    {post.hashtags.map((tag, idx) => (
                      <span key={idx} className="px-3 py-1 bg-purple-900/40 text-purple-300 rounded-full text-xs font-medium border border-purple-500/30">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {post.caption && (
                <div className="space-y-2">
                  <p className="text-sm text-gray-400 font-medium">Caption</p>
                  <p className="text-sm text-gray-300 leading-relaxed p-4 bg-gray-800/30 rounded-xl border border-gray-700">{post.caption}</p>
                </div>
              )}

              {post.url && (
                <a href={post.url} target="_blank" rel="noopener noreferrer" 
                  className="block w-full text-center py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 rounded-xl text-white font-semibold transition shadow-lg">
                  View on Instagram →
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const ImageCard = ({ post, onClick }) => {
    const badge = getFollowerBadge(post.followersCount);
    const [imageLoaded, setImageLoaded] = useState(false);

    return (
      <div onClick={onClick} className="group cursor-pointer relative overflow-hidden rounded-2xl bg-gray-900 transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl hover:shadow-purple-500/20">
        {!imageLoaded && (
          <div className="absolute inset-0 bg-gradient-to-br from-gray-800 to-gray-900 animate-pulse flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}
        <img
          src={post.imageUrl}
          alt="Fashion post"
          className={`w-full h-auto object-cover transition-all duration-500 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => setImageLoaded(true)}
          onError={(e) => {
            e.target.src = 'https://via.placeholder.com/400x600/1a1a1a/666?text=No+Image';
            setImageLoaded(true);
          }}
          loading="lazy" // Added lazy loading for better performance
        />
        
        {badge && (
          <div className={`absolute top-3 left-3 bg-gradient-to-r ${badge.color} text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-lg backdrop-blur-sm flex items-center gap-1`}>
            <span>{badge.icon}</span>
            {badge.label}
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="absolute bottom-0 left-0 right-0 p-4 space-y-2">
            {post.likesCount !== -1 && (
              <div className="flex items-center gap-2 text-white">
                <Heart className="w-4 h-4" fill="currentColor" />
                <span className="font-semibold">{formatNumber(post.likesCount)}</span>
              </div>
            )}
            {post.hashtags && post.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {post.hashtags.slice(0, 3).map((tag, i) => (
                  <span key={i} className="text-xs text-purple-300 bg-purple-900/50 px-2 py-0.5 rounded-full backdrop-blur-sm">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // FIXED: Better masonry grid with consistent image loading
  const MasonryGrid = ({ posts }) => {
    const [columnCount, setColumnCount] = useState(5);

    useEffect(() => {
      const updateColumnCount = () => {
        if (window.innerWidth < 768) setColumnCount(2);
        else if (window.innerWidth < 1024) setColumnCount(3);
        else if (window.innerWidth < 1536) setColumnCount(4);
        else setColumnCount(5);
      };

      updateColumnCount();
      window.addEventListener('resize', updateColumnCount);
      return () => window.removeEventListener('resize', updateColumnCount);
    }, []);

    const columns = Array.from({ length: columnCount }, () => []);

    // Simple distribution without random heights for better consistency
    posts.forEach((post, index) => {
      columns[index % columnCount].push(post);
    });

    return (
      <div className="flex gap-4">
        {columns.map((column, colIdx) => (
          <div key={colIdx} className="flex-1 flex flex-col gap-4">
            {column.map((post, idx) => (
              <ImageCard
                key={`${colIdx}-${idx}`}
                post={post}
                onClick={() => setSelectedPost(post)}
              />
            ))}
          </div>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="relative w-24 h-24 mx-auto mb-6">
            <div className="absolute inset-0 border-4 border-purple-500/30 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
          <p className="text-white text-xl font-semibold">Loading Fashion Data...</p>
          <p className="text-gray-400 text-sm mt-2">Preparing your inspiration</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <div className="text-center max-w-md p-8 bg-gray-900 rounded-2xl border border-red-500/20">
          <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-red-500" />
          </div>
          <p className="text-red-400 text-lg font-semibold mb-2">Connection Error</p>
          <p className="text-gray-400 mb-6">{error}</p>
          <p className="text-sm text-gray-500 mb-4">Make sure backend is running at http://localhost:5000</p>
          <button onClick={fetchData} className="px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 rounded-xl text-white font-semibold transition">
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const filteredPosts = getFilteredPosts();
  const stats = {
    total: allPosts.length,
    filtered: filteredPosts.length,
    top1: allPosts.filter(p => getFollowerBadge(p.followersCount)?.label === 'Top 1%').length,
    locations: new Set(allPosts.filter(p => p.locationName).map(p => p.locationName)).size
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* FIXED: New Header Design - Centered NEON title, no user info */}
      <header className="border-b border-gray-800 px-6 py-4 sticky top-0 bg-black/95 backdrop-blur-xl z-40 shadow-lg shadow-purple-500/5">
        <div className="max-w-[2000px] mx-auto">
          {/* Centered NEON Title */}
          <div className="text-center mb-4">
            <h1 className="text-4xl font-bold mb-2">
              <span className="bg-gradient-to-r from-purple-400 via-pink-400 to-blue-400 bg-clip-text text-transparent">
                NEON
              </span>
            </h1>
            <p className="text-xs text-gray-500">Fashion Intelligence Platform</p>
          </div>

          {/* Navigation and Filters Row */}
          <div className="flex items-center justify-between">
            {/* Navigation */}
            <nav className="flex gap-4">
              <button 
                onClick={() => { setCurrentPage('inspire'); setPageNumber(1); }}
                className={`px-6 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
                  currentPage === 'inspire' 
                    ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg' 
                    : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                Inspire
              </button>
              <button 
                onClick={() => setCurrentPage('radar')}
                className={`px-6 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
                  currentPage === 'radar' 
                    ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg' 
                    : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}
              >
                <MapPin className="w-4 h-4" />
                Radar
              </button>
            </nav>

            {/* Filters Toggle - Only show on Inspire page */}
            {currentPage === 'inspire' && (
              <button 
                onClick={() => setFiltersExpanded(!filtersExpanded)}
                className="px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 rounded-xl font-medium transition-all flex items-center gap-2"
              >
                <Filter className="w-4 h-4" />
                <span>Filters</span>
                {filtersExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            )}
          </div>

          {/* Expandable Filters Section */}
          {currentPage === 'inspire' && filtersExpanded && (
            <div className="mt-6 space-y-4 animate-in fade-in duration-300">
              {/* Stats Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-gradient-to-br from-purple-900/30 to-purple-800/20 rounded-xl p-4 border border-purple-500/20">
                  <p className="text-sm text-gray-400 mb-1">Total Posts</p>
                  <p className="text-2xl font-bold">{formatNumber(stats.total)}</p>
                </div>
                <div className="bg-gradient-to-br from-pink-900/30 to-pink-800/20 rounded-xl p-4 border border-pink-500/20">
                  <p className="text-sm text-gray-400 mb-1">Top 1%</p>
                  <p className="text-2xl font-bold">{stats.top1}</p>
                </div>
                <div className="bg-gradient-to-br from-blue-900/30 to-blue-800/20 rounded-xl p-4 border border-blue-500/20">
                  <p className="text-sm text-gray-400 mb-1">Locations</p>
                  <p className="text-2xl font-bold">{stats.locations}</p>
                </div>
                <div className="bg-gradient-to-br from-green-900/30 to-green-800/20 rounded-xl p-4 border border-green-500/20">
                  <p className="text-sm text-gray-400 mb-1">Showing</p>
                  <p className="text-2xl font-bold">{formatNumber(stats.filtered)}</p>
                </div>
              </div>

              {/* Search and Quick Filters */}
              <div className="space-y-4">
                <div className="flex gap-4 items-center">
                  <div className="flex-1 flex items-center gap-3 bg-gray-900 rounded-xl px-4 py-3 border border-gray-800">
                    <Search className="w-5 h-5 text-purple-400" />
                    <input 
                      type="text" 
                      placeholder="Search hashtags, captions, locations..." 
                      className="flex-1 bg-transparent outline-none text-sm"
                      value={searchQuery} 
                      onChange={(e) => { setSearchQuery(e.target.value); setPageNumber(1); }} 
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  {[
                    { id: 'all', label: 'All Posts', icon: Filter },
                    { id: 'top', label: 'Top Influencers', icon: Flame },
                    { id: 'liked', label: 'Most Liked', icon: Heart },
                    { id: 'recent', label: 'Recent', icon: Clock }
                  ].map(filter => (
                    <button 
                      key={filter.id} 
                      onClick={() => { setQuickFilter(filter.id); setPageNumber(1); }}
                      className={`px-4 py-2 rounded-xl font-medium transition-all flex items-center gap-2 ${
                        quickFilter === filter.id 
                          ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg' 
                          : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                      }`}
                    >
                      <filter.icon className="w-4 h-4" />
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-[2000px] mx-auto px-6 py-6">
        {currentPage === 'inspire' ? (
          <>
            {/* FIXED: Masonry grid with proper image loading */}
            <MasonryGrid posts={displayedPosts} />
            
            {/* FIXED: Better loading indicator */}
            <div ref={observerTarget} className="py-8 flex justify-center">
              {loadingMore && (
                <div className="flex items-center gap-3 text-gray-400">
                  <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                  <span>Loading more fashion inspiration...</span>
                </div>
              )}
              {!loadingMore && displayedPosts.length >= filteredPosts.length && filteredPosts.length > 0 && (
                <p className="text-gray-500 text-center">
                  ✨ All caught up! Showing {filteredPosts.length} of {stats.total} posts
                </p>
              )}
              {filteredPosts.length === 0 && (
                <p className="text-gray-500 text-center">
                  No posts found matching your filters. Try adjusting your search.
                </p>
              )}
            </div>
          </>
        ) : (
          // Radar page remains the same
          <div className="space-y-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-3xl font-bold mb-2 bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                  Global Fashion Map
                </h2>
                <p className="text-gray-400">Explore fashion trends by location</p>
              </div>
            </div>

            <div className="bg-gray-900 rounded-2xl overflow-hidden border border-gray-800 mb-6" style={{ height: '500px' }}>
              <MapContainer center={[25, 25]} zoom={2} style={{ height: '100%', width: '100%' }} className="z-0">
                <TileLayer
                  url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                  attribution='&copy; <a href="https://carto.com/">CARTO</a>'
                />
                {getLocationData().map(([location, posts]) => {
                  const coords = getCoordinates(location);
                  if (!coords) return null;
                  return (
                    <Marker key={location} position={coords}>
                      <Popup>
                        <div className="text-black">
                          <p className="font-bold">{location}</p>
                          <p className="text-sm">{posts.length} posts</p>
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}
              </MapContainer>
            </div>

            <div className="space-y-6">
              {getLocationData().map(([location, locationPosts]) => (
                <div key={location} className="bg-gray-900 rounded-2xl p-6 border border-gray-800 hover:border-purple-500/30 transition">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 flex items-center justify-center">
                        <MapPin className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold">{location}</h3>
                        <p className="text-sm text-gray-400">{locationPosts.length} posts from this location</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-400">Top Influencer</p>
                      <p className="text-lg font-bold text-purple-400">{formatNumber(locationPosts[0]?.followersCount)}</p>
                    </div>
                  </div>
                  
                  <p className="text-sm text-gray-400 mb-4 font-medium">Top 10 Posts by Followers</p>
                  
                  <div className="grid grid-cols-5 lg:grid-cols-10 gap-3">
                    {locationPosts.slice(0, 10).map((post, idx) => {
                      const badge = getFollowerBadge(post.followersCount);
                      return (
                        <div key={idx} onClick={() => setSelectedPost(post)} className="group cursor-pointer relative">
                          <div className="aspect-square bg-gray-800 rounded-xl overflow-hidden ring-2 ring-transparent group-hover:ring-purple-500 transition-all">
                            <img src={post.imageUrl} alt="Post" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                              onError={(e) => e.target.src = 'https://via.placeholder.com/200/1a1a1a/666?text=No+Image'} />
                          </div>
                          {badge && (
                            <div className="absolute -top-2 -right-2 text-lg">{badge.icon}</div>
                          )}
                          <div className="text-center mt-2">
                            <p className="text-xs text-gray-400 font-semibold">{formatNumber(post.followersCount)}</p>
                            <p className="text-xs text-gray-600">#{idx + 1}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {selectedPost && (
        <ImageModal 
          post={selectedPost} 
          onClose={() => setSelectedPost(null)}
          onNext={() => {
            const currentIndex = displayedPosts.findIndex(p => p === selectedPost);
            if (currentIndex < displayedPosts.length - 1) {
              setSelectedPost(displayedPosts[currentIndex + 1]);
            }
          }}
          onPrev={() => {
            const currentIndex = displayedPosts.findIndex(p => p === selectedPost);
            if (currentIndex > 0) {
              setSelectedPost(displayedPosts[currentIndex - 1]);
            }
          }}
        />
      )}
    </div>
  );
};

export default FashionApp;