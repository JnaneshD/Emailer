import { CATEGORIES, type CategoryKey } from '@/types';
import { cn } from '@/lib/utils';

interface CategorySelectorProps {
  value: CategoryKey | '';
  onChange: (key: CategoryKey) => void;
}

export function CategorySelector({ value, onChange }: CategorySelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {Object.values(CATEGORIES).map(cat => {
        const isSelected = value === cat.key;
        return (
          <button
            key={cat.key}
            type="button"
            onClick={() => onChange(cat.key)}
            className={cn(
              `relative group flex flex-col items-start gap-2 p-4 rounded-xl border-2 text-left
               transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2`,
              isSelected
                ? `border-transparent shadow-lg scale-[1.02] ${categoryRingClass(cat.key)}`
                : 'border-border bg-white hover:border-border/70 hover:shadow-md hover:scale-[1.01]'
            )}
            style={isSelected ? {
              background: `linear-gradient(135deg, ${cat.colorPrimary}15, ${cat.colorSecondary}25)`,
              borderColor: cat.colorPrimary,
            } : undefined}
          >
            {/* Badge */}
            <span className="text-2xl">{cat.badge}</span>

            {/* Label */}
            <div>
              <div className={cn(
                'font-semibold text-sm leading-tight',
                isSelected ? 'text-foreground' : 'text-foreground/80'
              )}
              style={isSelected ? { color: cat.colorPrimary } : undefined}
              >
                {cat.label}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                {cat.tone}
              </div>
            </div>

            {/* Selected check */}
            {isSelected && (
              <div
                className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center text-white text-xs animate-pop-in"
                style={{ backgroundColor: cat.colorPrimary }}
              >
                ✓
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

function categoryRingClass(key: CategoryKey): string {
  const map: Record<CategoryKey, string> = {
    innovation: 'focus:ring-indigo-500',
    individual: 'focus:ring-emerald-500',
    leadership: 'focus:ring-blue-600',
    team: 'focus:ring-amber-500',
  };
  return map[key];
}
