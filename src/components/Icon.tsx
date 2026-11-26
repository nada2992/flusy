import {
  Award, Baby, Banknote, Briefcase, Car, Coffee, Coins, CreditCard, Dumbbell, Fuel, Gem, Gift, GraduationCap, Heart,
  HeartPulse, Home, Landmark, Laptop, Package, PawPrint, PiggyBank, Plane, Popcorn, Repeat, Shield, Shirt, ShoppingBag,
  Smartphone, Sparkles, Target, TrendingUp, Utensils, Wallet, Zap, type LucideIcon,
} from 'lucide-react';

const MAP: Record<string, LucideIcon> = {
  award: Award, baby: Baby, banknote: Banknote, briefcase: Briefcase, car: Car, coffee: Coffee, coins: Coins,
  'credit-card': CreditCard, dumbbell: Dumbbell, fuel: Fuel, gem: Gem, gift: Gift, 'graduation-cap': GraduationCap,
  heart: Heart, 'heart-pulse': HeartPulse, home: Home, landmark: Landmark, laptop: Laptop, package: Package,
  'paw-print': PawPrint, 'piggy-bank': PiggyBank, plane: Plane, popcorn: Popcorn, repeat: Repeat, shield: Shield,
  shirt: Shirt, 'shopping-bag': ShoppingBag, smartphone: Smartphone, sparkles: Sparkles, target: Target,
  'trending-up': TrendingUp, utensils: Utensils, wallet: Wallet, zap: Zap,
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const C = MAP[name] || Package;
  return <C size={size} strokeWidth={1.75} aria-hidden />;
}

export const ACCOUNT_ICON: Record<string, string> = { cash: 'banknote', bank: 'landmark', card: 'credit-card', wallet: 'wallet' };

/** Rounded square tile with the item's color as a tint. */
export function IconTile({ name, color, size = 40 }: { name: string; color?: string; size?: number }) {
  return (
    <span
      className="tile"
      style={{ width: size, height: size, color: color || 'var(--text-2)', background: color ? `color-mix(in srgb, ${color} 14%, transparent)` : 'var(--soft)' }}
    >
      <Icon name={name} size={Math.round(size * 0.48)} />
    </span>
  );
}
