import { Button } from '@chatlogix/ui';

interface ProfileSuccessAnimationProps {
  businessName: string;
  shopAddress?: string | null;
  profilePictureUrl?: string | null;
  category?: string | null;
  phone?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  website?: string | null;
  bio?: string | null;
  onViewProfile?: () => void;
  onClose?: () => void;
}

function getInitials(businessName: string): string {
  const letters = businessName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]);
  return letters.join('').toUpperCase() || '?';
}

export function ProfileSuccessAnimation({
  businessName,
  shopAddress,
  profilePictureUrl,
  category,
  phone,
  instagram,
  facebook,
  website,
  bio,
  onViewProfile,
  onClose,
}: ProfileSuccessAnimationProps) {
  return (
    <div className="py-6 px-4 flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-300">
      <style>{`
        @keyframes draw-tick {
          0% { stroke-dashoffset: 48; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes pop-circle {
          0% { transform: scale(0.35); opacity: 0; }
          60% { transform: scale(1.15); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes ripple-ring {
          0% { transform: scale(0.8); opacity: 0.85; }
          100% { transform: scale(1.75); opacity: 0; }
        }
        .anim-draw-tick {
          stroke-dasharray: 48;
          stroke-dashoffset: 48;
          animation: draw-tick 0.55s 0.2s cubic-bezier(0.65, 0, 0.45, 1) forwards;
        }
        .anim-pop-circle {
          animation: pop-circle 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        .anim-ripple-ring {
          animation: ripple-ring 1.6s cubic-bezier(0.25, 0.46, 0.45, 0.94) infinite;
        }
      `}</style>

      {/* Animated Green Circle with Pulsing Ripple & Drawing Tick */}
      <div className="relative flex items-center justify-center my-3">
        {/* Ripple Wave 1 */}
        <div className="absolute h-24 w-24 rounded-full bg-emerald-400/40 anim-ripple-ring" />
        {/* Ripple Wave 2 */}
        <div
          className="absolute h-28 w-28 rounded-full bg-emerald-300/30 anim-ripple-ring"
          style={{ animationDelay: '0.45s' }}
        />

        {/* Main Glowing Circle */}
        <div className="relative h-20 w-20 rounded-full bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 text-white flex items-center justify-center shadow-xl shadow-emerald-500/40 anim-pop-circle">
          <svg
            className="w-11 h-11 text-white"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" className="anim-draw-tick" />
          </svg>
        </div>
      </div>

      {/* Pulsing Success Badge */}
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold mt-3 mb-2 animate-in fade-in duration-300">
        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
        <span>Update Successful</span>
      </div>

      {/* Headline */}
      <h3 className="text-xl font-extrabold text-gray-900 tracking-tight sm:text-2xl mt-1">
        Successfully Updated Your Profile Details!
      </h3>

      <p className="text-xs sm:text-sm text-gray-600 max-w-sm mt-1.5 leading-relaxed">
        Your shop profile, address, and picture have been saved and are now live.
      </p>

      {/* Live Preview Card */}
      <div className="w-full mt-5 p-3.5 rounded-xl bg-gradient-to-r from-emerald-50/90 to-teal-50/70 border border-emerald-200/90 text-left flex items-start gap-3.5 shadow-sm">
        {profilePictureUrl ? (
          <img
            src={profilePictureUrl}
            alt={businessName}
            className="h-14 w-14 rounded-xl object-cover border-2 border-emerald-400 shadow-sm flex-shrink-0"
          />
        ) : (
          <div className="h-14 w-14 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center text-xl font-bold shadow-sm flex-shrink-0">
            {getInitials(businessName)}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-bold text-gray-900 text-sm truncate">
              {businessName || 'Your Shop'}
            </h4>
            {category && (
              <span className="text-[10px] font-medium bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                {category}
              </span>
            )}
          </div>

          {phone && (
            <p className="text-[11px] text-gray-600 font-mono mt-0.5">
              📞 {phone}
            </p>
          )}

          {bio && (
            <p className="text-xs text-gray-600 italic mt-0.5 line-clamp-1">
              &ldquo;{bio}&rdquo;
            </p>
          )}

          {shopAddress ? (
            <p className="text-xs text-gray-700 mt-1 line-clamp-2">
              <span className="text-emerald-700 font-semibold">📍 </span>
              {shopAddress}
            </p>
          ) : (
            <p className="text-xs text-gray-400 italic mt-0.5">No shop address specified</p>
          )}

          {(instagram || facebook || website) && (
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {instagram && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-pink-700 bg-pink-50 border border-pink-200 px-2 py-0.5 rounded-full">
                  <span>📸</span>
                  <span>{instagram.startsWith('@') ? instagram : `@${instagram}`}</span>
                </span>
              )}
              {facebook && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                  <span>📘</span>
                  <span>Facebook</span>
                </span>
              )}
              {website && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                  <span>🌐</span>
                  <span>Website</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="w-full mt-6 flex items-center justify-center gap-3">
        {onViewProfile && (
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={onViewProfile}
            className="w-full sm:w-auto px-6 text-xs font-semibold shadow-md shadow-emerald-500/20 bg-emerald-600 hover:bg-emerald-700 border-none"
          >
            <span>View Updated Profile</span>
          </Button>
        )}

        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onClose}
            className="w-full sm:w-auto px-5 text-xs border border-gray-300 hover:bg-gray-100"
          >
            <span>Close</span>
          </Button>
        )}
      </div>
    </div>
  );
}
