// Shared TypeScript types matching backend Pydantic schemas

export type CategoryKey = 'innovation' | 'individual' | 'leadership' | 'team';

export interface CategoryConfig {
  key: CategoryKey;
  label: string;
  badge: string;
  headerLabel: string;
  colorPrimary: string;
  colorSecondary: string;
  colorLight: string;
  gradientClass: string;
  subjectPattern: string;
  tone: string;
}

export const CATEGORIES: Record<CategoryKey, CategoryConfig> = {
  innovation: {
    key: 'innovation',
    label: 'Innovation',
    badge: '💡',
    headerLabel: 'Celebrating Innovation',
    colorPrimary: '#4F46E5',
    colorSecondary: '#7C3AED',
    colorLight: '#EEF2FF',
    gradientClass: 'category-innovation',
    subjectPattern: '💡 Brilliant thinking, {recipient_short_name} — Innovation Recognition',
    tone: 'Forward-looking, inventive',
  },
  individual: {
    key: 'individual',
    label: 'Individual Recognition',
    badge: '⭐',
    headerLabel: 'Recognizing Excellence',
    colorPrimary: '#059669',
    colorSecondary: '#047857',
    colorLight: '#ECFDF5',
    gradientClass: 'category-individual',
    subjectPattern: '⭐ You\'re making a real difference, {recipient_short_name}',
    tone: 'Appreciative, personal impact',
  },
  leadership: {
    key: 'leadership',
    label: 'Leadership',
    badge: '🏆',
    headerLabel: 'Excellent Leadership',
    colorPrimary: '#1D4ED8',
    colorSecondary: '#1E40AF',
    colorLight: '#EFF6FF',
    gradientClass: 'category-leadership',
    subjectPattern: '🏆 Leadership that inspires — Thank you, {recipient_short_name}',
    tone: 'Executive, strategic',
  },
  team: {
    key: 'team',
    label: 'Team Recognition',
    badge: '🤝',
    headerLabel: 'Team Celebration',
    colorPrimary: '#D97706',
    colorSecondary: '#B45309',
    colorLight: '#FFFBEB',
    gradientClass: 'category-team',
    subjectPattern: '🤝 Your team did something amazing — {recipient_short_name} & the crew',
    tone: 'Collaborative, celebratory',
  },
};

export interface Recognition {
  id: number;
  sender_name: string;
  sender_email: string;
  recipients: string[];
  category: CategoryKey;
  message: string;
  subject: string;
  bcc_sender: boolean;
  created_at: string;
  delivery_status: 'sent' | 'failed' | 'pending';
  delivery_mode: string;
  error_detail?: string;
}

export interface AdminAnalytics {
  stats: {
    total: number;
    this_week: number;
    this_month: number;
    unique_recipients: number;
    by_category: Record<string, number>;
    by_status: Record<string, number>;
  };
  top_senders: { sender_email: string; sender_name: string; count: number }[];
  top_recipients: { recipient: string; count: number }[];
  time_series: { date: string; count: number }[];
}
