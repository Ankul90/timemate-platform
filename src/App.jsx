import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import {
  Activity,
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Heart,
  Home,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Lock,
  MapPin,
  Menu,
  Music,
  MessageCircle,
  Mic,
  Square,
  MoreHorizontal,
  Pencil,
  Paperclip,
  Trash2,
  Trash,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Star,
  User,
  UserPlus,
  Users,
  Wallet,
  X
} from 'lucide-react';

import { supabase } from './lib/supabase';
import GLOBAL_COUNTRIES_DATA from './data/countries.json';
import { createPortal } from 'react-dom';
import { enableTimeMatePush, listenTimeMatePush } from './lib/firebase-messaging';
import './owner-dashboard.css';
import TimeMateAIAssistant from './TimeMateAIAssistant.jsx';
import ProfileAccountSettings from './components/ProfileAccountSettings.jsx';
import DatingExperienceHome from './components/DatingExperienceHome.jsx';
import './BookingExperience.css';
import './DatingAppSkin.css';

/* ==========================================
   TIMEMATE CONFIGURATION
========================================== */

const APP_NAME = 'TimeMate';
const MINIMUM_AGE = 18;

// Language choices are stored as BCP-47 base language codes.
// English and Hindi have reviewed UI dictionaries; other languages safely fall back to English.
const APP_LANGUAGES = [
  { code: 'en', label: 'English' }, { code: 'hi', label: 'हिन्दी' },
  { code: 'bn', label: 'বাংলা' }, { code: 'ta', label: 'தமிழ்' },
  { code: 'te', label: 'తెలుగు' }, { code: 'mr', label: 'मराठी' },
  { code: 'gu', label: 'ગુજરાતી' }, { code: 'pa', label: 'ਪੰਜਾਬੀ' },
  { code: 'ur', label: 'اردو' }, { code: 'ar', label: 'العربية' },
  { code: 'fr', label: 'Français' }, { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' }, { code: 'de', label: 'Deutsch' },
  { code: 'it', label: 'Italiano' }, { code: 'nl', label: 'Nederlands' },
  { code: 'ru', label: 'Русский' }, { code: 'uk', label: 'Українська' },
  { code: 'tr', label: 'Türkçe' }, { code: 'zh', label: '中文' },
  { code: 'ja', label: '日本語' }, { code: 'ko', label: '한국어' },
  { code: 'id', label: 'Bahasa Indonesia' }, { code: 'ms', label: 'Bahasa Melayu' },
  { code: 'th', label: 'ไทย' }, { code: 'vi', label: 'Tiếng Việt' },
  { code: 'sw', label: 'Kiswahili' }, { code: 'fa', label: 'فارسی' },
  { code: 'he', label: 'עברית' }, { code: 'pl', label: 'Polski' },
  { code: 'ro', label: 'Română' }, { code: 'el', label: 'Ελληνικά' }
];

const GLOBAL_COUNTRIES = GLOBAL_COUNTRIES_DATA.map((country) => ({
  ...country,
  timezone: country.timezones?.length === 1 ? country.timezones[0] : null
}));
const COUNTRY_BY_CODE = Object.fromEntries(GLOBAL_COUNTRIES.map((country) => [country.code, country]));
function countryCurrency(code) { return COUNTRY_BY_CODE[code]?.currency || null; }
function countryTimezone(code) {
  const country = COUNTRY_BY_CODE[code];
  if (!country) return null;
  const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (country.timezones?.includes(deviceTimezone)) return deviceTimezone;
  return country.timezones?.length === 1 ? country.timezones[0] : null;
}
function defaultCountryTimezone(code) {
  return COUNTRY_BY_CODE[code]?.timezones?.[0] || null;
}
function isValidCountryTimezone(code, timezone) {
  return Boolean(timezone && COUNTRY_BY_CODE[code]?.timezones?.includes(timezone));
}
function countryOptions(selectedCode, onChange, required = true) {
  return <select className="tm-input" value={selectedCode || 'IN'} onChange={onChange} required={required}>
    {GLOBAL_COUNTRIES.map((country) => <option key={country.code} value={country.code}>{country.name} ({country.code}) · {country.currency}</option>)}
  </select>;
}

const ACTIVITIES = [
  'Coffee & Conversation',
  'City Tours',
  'Shopping',
  'Movies',
  'Restaurants & Food',
  'Travel & Sightseeing',
  'Sports & Fitness',
  'Events & Social Activities'
];

const BOOKING_STATUSES = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  completed: 'Completed'
};

/* ==========================================
   HELPER FUNCTIONS
========================================== */

function ageFromDate(dateOfBirth) {
  if (!dateOfBirth) return 0;

  const birthDate = new Date(`${dateOfBirth}T00:00:00`);

  if (Number.isNaN(birthDate.getTime())) return 0;

  const today = new Date();

  let age = today.getFullYear() - birthDate.getFullYear();

  const monthDifference =
    today.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 &&
      today.getDate() < birthDate.getDate())
  ) {
    age--;
  }

  return age;
}

function getAppLocale() {
  try {
    const selectedLanguage = typeof localStorage !== 'undefined' ? localStorage.getItem('timemate-ui-language') : null;
    const localeAliases = { en: 'en-IN', hi: 'hi-IN', pt: 'pt-BR', zh: 'zh-CN', ar: 'ar', fa: 'fa', he: 'he' };
    if (selectedLanguage && APP_LANGUAGES.some((language) => language.code === selectedLanguage)) {
      return localeAliases[selectedLanguage] || selectedLanguage;
    }
    return typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-IN';
  } catch {
    return 'en-IN';
  }
}

function formatDate(value) {
  if (!value) return 'Not available';

  return new Date(value).toLocaleDateString(getAppLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getZonedDateTimeParts(value, timeZone) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, Number(part.value)]));
  return { year: values.year, month: values.month, day: values.day, hour: values.hour, minute: values.minute };
}

function dateTimeLocalToUtc(value, timeZone) {
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2})$/.exec(String(value || ''));
  if (!match) return new Date(NaN);
  const target = {
    year: Number(match[1]), month: Number(match[2]), day: Number(match[3]),
    hour: Number(match[4]), minute: Number(match[5])
  };
  const targetUtc = Date.UTC(target.year, target.month - 1, target.day, target.hour, target.minute);
  let candidate = targetUtc;
  try {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const actual = getZonedDateTimeParts(new Date(candidate), timeZone);
      const representedUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute);
      const difference = targetUtc - representedUtc;
      if (difference === 0) break;
      candidate += difference;
    }
    const check = getZonedDateTimeParts(new Date(candidate), timeZone);
    if (check.year !== target.year || check.month !== target.month || check.day !== target.day || check.hour !== target.hour || check.minute !== target.minute) {
      return new Date(NaN);
    }
    return new Date(candidate);
  } catch {
    return new Date(NaN);
  }
}

function dateTimeLocalValue(value, timeZone) {
  try {
    const parts = getZonedDateTimeParts(value, timeZone);
    return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}T${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
  } catch {
    const date = value instanceof Date ? value : new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
}

function formatDateTime(value, timeZone) {
  if (!value) return 'Not scheduled';

  try {
    return new Intl.DateTimeFormat(getAppLocale(), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZoneName: 'short',
      ...(timeZone ? { timeZone } : {})
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString(getAppLocale());
  }
}

function formatCurrency(value, currency = 'INR') {
  return new Intl.NumberFormat(getAppLocale(), {
    style: 'currency',
    currency: /^[A-Z]{3}$/.test(currency || '') ? currency : 'INR',
    maximumFractionDigits: 0
  }).format(Number(value || 0));
}

function getInitials(name) {
  return String(name || 'TimeMate')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function getErrorMessage(error) {
  return error?.message || 'Something went wrong. Please try again.';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    String(email || '').trim()
  );
}

/* ==========================================
   REUSABLE COMPONENTS
========================================== */

function Avatar({ name, image, size = 'normal' }) {
  return (
    <div className={`tm-avatar tm-avatar-${size}`}>
      {image ? (
        <img src={image} alt={`${name || 'User'} profile`} />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  const safeStatus = String(status || 'pending').toLowerCase();

  return (
    <span className={`tm-status tm-status-${safeStatus}`}>
      {safeStatus.replaceAll('_', ' ')}
    </span>
  );
}

function EmptyState({
  icon: Icon = Activity,
  title,
  description
}) {
  return (
    <div className="tm-empty-state">
      <div className="tm-empty-icon">
        <Icon size={28} />
      </div>

      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="tm-loading-screen">
      <div className="tm-loading-logo"><img src="/icons/icon-192.svg" alt="TimeMate logo" /></div>
      <h2>TimeMate</h2>
      <p>Preparing your experience...</p>
      <div className="tm-loader" />
    </div>
  );
}


function BookingCalendarPanel({ bookings = [], language = 'en', timezone = 'Asia/Kolkata' }) {
  const getToday = () => getZonedDateTimeParts(new Date(), timezone);
  const [month, setMonth] = useState(() => {
    const today = getToday();
    return new Date(Date.UTC(today.year, today.month - 1, 1, 12));
  });
  const [selectedDay, setSelectedDay] = useState(() => getToday().day);
  const isHindi = language === 'hi';
  const locale = isHindi ? 'hi-IN' : 'en-IN';
  useEffect(() => {
    const today = getToday();
    setMonth(new Date(Date.UTC(today.year, today.month - 1, 1, 12)));
    setSelectedDay(today.day);
  }, [timezone]);
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1, 12)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 12)).getUTCDate();
  const counts = new Map();
  bookings.forEach((booking) => {
    if (!booking.start_time) return;
    const date = getZonedDateTimeParts(booking.start_time, timezone);
    if (date.year !== year || date.month !== monthIndex + 1) return;
    counts.set(date.day, (counts.get(date.day) || 0) + 1);
  });
  const selectedDayNumber = Math.min(selectedDay, daysInMonth);
  const selectedDate = new Date(Date.UTC(year, monthIndex, selectedDayNumber, 12));
  const selectedBookings = bookings
    .filter((booking) => {
      if (!booking.start_time) return false;
      const date = getZonedDateTimeParts(booking.start_time, timezone);
      return date.year === year && date.month === monthIndex + 1 && date.day === selectedDayNumber;
    })
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const weekdays = isHindi ? ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const changeMonth = (offset) => {
    setMonth(new Date(Date.UTC(year, monthIndex + offset, 1, 12)));
    setSelectedDay(1);
  };
  const timeLabel = (value) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(new Date(value));
  const dateLabel = (value, options) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(value);
  return (
    <section className="tm-calendar-panel" aria-label={isHindi ? 'बुकिंग कैलेंडर' : 'Booking calendar'}>
      <div className="tm-calendar-heading">
        <div><span className="tm-eyebrow">{isHindi ? 'समय-सारणी' : 'SCHEDULE'}</span><h2>{isHindi ? 'बुकिंग कैलेंडर' : 'Booking Calendar'}</h2><p>{isHindi ? `बुकिंग आपके प्रोफ़ाइल समय क्षेत्र ${timezone} के अनुसार दिखाई जाती हैं।` : `Bookings are shown in your saved profile timezone: ${timezone}.`}</p></div>
        <div className="tm-calendar-controls">
          <button type="button" className="tm-btn tm-btn-secondary tm-btn-small" onClick={() => changeMonth(-1)} aria-label={isHindi ? 'पिछला महीना' : 'Previous month'}><ChevronLeft size={16}/></button>
          <strong>{dateLabel(month, { month: 'long', year: 'numeric' })}</strong>
          <button type="button" className="tm-btn tm-btn-secondary tm-btn-small" onClick={() => changeMonth(1)} aria-label={isHindi ? 'अगला महीना' : 'Next month'}><ChevronRight size={16}/></button>
        </div>
      </div>
      <div className="tm-calendar-grid">
        {weekdays.map((day) => <span className="tm-calendar-weekday" key={day}>{day}</span>)}
        {cells.map((day, index) => day ? (
          <button
            type="button"
            className={`tm-calendar-day tm-calendar-day-button${counts.has(day) ? ' has-booking' : ''}${selectedDay === day ? ' is-selected' : ''}`}
            key={day}
            onClick={() => setSelectedDay(day)}
            aria-pressed={selectedDay === day}
            aria-label={dateLabel(new Date(Date.UTC(year, monthIndex, day, 12)), { dateStyle: 'full' }) + (counts.has(day) ? `, ${counts.get(day)} ${isHindi ? 'बुकिंग' : 'bookings'}` : '')}
          >
            <span>{day}</span>
            {counts.has(day) && <small>{counts.get(day)} {isHindi ? 'बुकिंग' : counts.get(day) === 1 ? 'booking' : 'bookings'}</small>}
          </button>
        ) : <div className="tm-calendar-day is-empty" key={'blank-' + index}/>)}
      </div>
      <div className="tm-calendar-selected-day">
        <h3>{dateLabel(selectedDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>
        {selectedBookings.length ? (
          <div className="tm-calendar-booking-list">
            {selectedBookings.map((booking) => (
              <article className="tm-calendar-booking-item" key={booking.id}>
                <div className="tm-calendar-booking-time"><strong>{timeLabel(booking.start_time)} – {timeLabel(booking.end_time)}</strong><span>{booking.other_profile?.full_name || (isHindi ? 'TimeMate सदस्य' : 'TimeMate member')}</span></div>
                <StatusBadge status={booking.status}/>
              </article>
            ))}
          </div>
        ) : <p className="tm-calendar-empty">{isHindi ? 'इस तारीख पर कोई बुकिंग निर्धारित नहीं है।' : 'No bookings are scheduled for this date.'}</p>}
      </div>
      <p className="tm-calendar-legend"><i/> {isHindi ? 'इस तारीख पर बुकिंग निर्धारित है' : 'Scheduled booking on this date'}</p>
    </section>
  );
}

/* ==========================================
   MAIN APPLICATION
========================================== */

export default function App() {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);

  const [profile, setProfile] = useState(null);
  const [companionProfile, setCompanionProfile] = useState(null);
  const [companionPhotoPath, setCompanionPhotoPath] = useState('');
  const [myVerification, setMyVerification] = useState(null);
  const [verificationFile, setVerificationFile] = useState(null);
  const [adminVerifications, setAdminVerifications] = useState([]);

  const [companions, setCompanions] = useState([]);
  const [connectionRequests, setConnectionRequests] = useState([]);
  const [connections, setConnections] = useState([]);
  const [profileAccessRequests, setProfileAccessRequests] = useState([]);
  const [selectedProfilePreview, setSelectedProfilePreview] = useState(null);
  const [selectedProfilePosts, setSelectedProfilePosts] = useState([]);
  const [selectedProfilePostsLoading, setSelectedProfilePostsLoading] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [chatTyping, setChatTyping] = useState(false);
  const [chatPreferences, setChatPreferences] = useState({ is_pinned: false, is_archived: false, is_muted: false });
  const typingTimerRef = useRef(null);
  const [messageActionTarget, setMessageActionTarget] = useState(null);
  const messageLongPressTimer = useRef(null);
  const messageLoadSequenceRef = useRef(0);

  const [isAdmin, setIsAdmin] = useState(false);
  const [platformSettings, setPlatformSettings] = useState({
    site_name: 'TimeMate',
    support_email: '',
    allow_new_signups: true,
    maintenance_mode: false,
    allow_companion_applications: true,
    require_companion_verification: true,
    public_feed_enabled: true,
    comments_enabled: true,
    display_theme: 'dark',
    display_accent: '#18aab4',
    display_font_size: 'medium',
    display_density: 'comfortable',
    display_home: 'explore',
    enabled_countries: ['IN'],
    default_country: 'IN',
    default_currency: 'INR'
  });
  const [platformSettingsLoaded, setPlatformSettingsLoaded] = useState(false);
  const [platformSettingsSaving, setPlatformSettingsSaving] = useState(false);
  const [publicDisplaySettingsOpen, setPublicDisplaySettingsOpen] = useState(false);
  const [personalDisplay, setPersonalDisplay] = useState(() => {
    try {
      return {
        theme: (() => { const savedTheme = localStorage.getItem('timemate-personal-theme'); const themeVersion = localStorage.getItem('timemate-theme-version'); if (themeVersion !== '2') { localStorage.setItem('timemate-personal-theme', 'dark'); localStorage.setItem('timemate-theme-version', '2'); return 'dark'; } return ['dark', 'light', 'system'].includes(savedTheme) ? savedTheme : 'dark'; })(),
        accent: localStorage.getItem('timemate-personal-accent') || '#18aab4',
        fontSize: localStorage.getItem('timemate-personal-font-size') || 'medium',
        density: localStorage.getItem('timemate-personal-density') || 'comfortable'
      };
    } catch {
      return { theme: 'dark', accent: '#18aab4', fontSize: 'medium', density: 'comfortable' };
    }
  });

  const [adminUsers, setAdminUsers] = useState([]);
  const [selectedAdminUser, setSelectedAdminUser] = useState(null);
  const [adminStaff, setAdminStaff] = useState([]);
  const [staffDraft, setStaffDraft] = useState({ userId: '', displayRole: 'Support Executive', department: 'Customer Support', permissions: [] });
  const [staffEditorOpen, setStaffEditorOpen] = useState(false);
  const [staffSaving, setStaffSaving] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [staffPermissions, setStaffPermissions] = useState([]);
  const [staffSection, setStaffSection] = useState(() => { try { return localStorage.getItem('timemate-staff-section') || 'overview'; } catch { return 'overview'; } });
  const [staffSectionData, setStaffSectionData] = useState([]);
  const [staffSectionLoading, setStaffSectionLoading] = useState(false);
  const [staffCanManageWork, setStaffCanManageWork] = useState(false);
  const [myAdminTasks, setMyAdminTasks] = useState([]);
  const [adminTasks, setAdminTasks] = useState([]);
  const [taskDraft, setTaskDraft] = useState({ title: '', description: '', department: 'General', priority: 'normal', assignedTo: '', dueAt: '' });
  const [taskSaving, setTaskSaving] = useState(false);

  const [adminApplications, setAdminApplications] = useState([]);
  const [adminBookings, setAdminBookings] = useState([]);
  const [adminSupportTickets, setAdminSupportTickets] = useState([]);
  const [adminSafetyReports, setAdminSafetyReports] = useState([]);
  const [adminPayoutRequests, setAdminPayoutRequests] = useState([]);
  const [myPayoutRequests, setMyPayoutRequests] = useState([]);
  const [myPaymentRecords, setMyPaymentRecords] = useState([]);
  const [walletLedger, setWalletLedger] = useState([]);
  const [walletBalancePaise, setWalletBalancePaise] = useState(0);
  const [walletPendingPaise, setWalletPendingPaise] = useState(0);
  const [payingBookingId, setPayingBookingId] = useState(null);
  const [adminFinancials, setAdminFinancials] = useState([]);
  const [commissionBps, setCommissionBps] = useState(1500);
  const [commissionDraft, setCommissionDraft] = useState('15');
  const [payoutForm, setPayoutForm] = useState({ amount: '', payoutDestination: '' });
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutDrafts, setPayoutDrafts] = useState({});
  const [safetyReportDrafts, setSafetyReportDrafts] = useState({});
  const [mySafetyReports, setMySafetyReports] = useState([]);
  const [safetyForm, setSafetyForm] = useState({ companionId: '', category: 'unsafe_behavior', description: '' });
  const [safetySubmitting, setSafetySubmitting] = useState(false);
  const [supportReplyDrafts, setSupportReplyDrafts] = useState({});
  const [mySupportTickets, setMySupportTickets] = useState([]);
  const [supportForm, setSupportForm] = useState({ subject: '', category: 'general', message: '' });
  const [supportSubmitting, setSupportSubmitting] = useState(false);

  const [uiLanguage, setUiLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem('timemate-ui-language');
      return APP_LANGUAGES.some((language) => language.code === saved) ? saved : 'en';
    } catch { return 'en'; }
  });
  const [activeTab, setActiveTab] = useState(() => { try { return localStorage.getItem('timemate-active-tab') || 'feed'; } catch { return 'feed'; } });
  const [activeExperienceRole, setActiveExperienceRole] = useState('customer');
  const [bookingViewFilter, setBookingViewFilter] = useState('all');
  useEffect(() => {
    const mode = profile?.account_mode || user?.user_metadata?.account_mode || 'customer';
    if (mode === 'companion') setActiveExperienceRole('companion');
    else if (mode === 'customer') setActiveExperienceRole('customer');
    else if (mode === 'both') {
      try {
        const savedRole = localStorage.getItem('timemate-active-experience-role');
        setActiveExperienceRole(savedRole === 'companion' ? 'companion' : 'customer');
      } catch { setActiveExperienceRole('customer'); }
    }
  }, [profile?.account_mode, user?.user_metadata?.account_mode]);
  const [ownerSection, setOwnerSection] = useState(() => { try { return localStorage.getItem('timemate-owner-section') || 'overview'; } catch { return 'overview'; } });

  useEffect(() => {
    try { localStorage.setItem('timemate-active-tab', activeTab); } catch { /* storage may be unavailable */ }
  }, [activeTab]);
  useEffect(() => {
    try { localStorage.setItem('timemate-owner-section', ownerSection); } catch { /* storage may be unavailable */ }
  }, [ownerSection]);
  useEffect(() => {
    try { localStorage.setItem('timemate-staff-section', staffSection); } catch { /* storage may be unavailable */ }
  }, [staffSection]);

  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  /* ==========================================
     AUTHENTICATION SESSION
  ========================================== */

  useEffect(() => {
    let mounted = true;

    console.info('[TimeMate] early auth initialization started');
    const authFallbackTimer = window.setTimeout(() => {
      if (!mounted) return;
      console.warn('[TimeMate] auth initialization exceeded 7 seconds; releasing startup screen');
      setError((current) => current || 'Session could not be restored automatically. Please sign in.');
      setLoading(false);
    }, 7000);

    async function initializeAuth() {
      try {
        const {
          data: { session: currentSession },
          error: sessionError
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;
        if (!mounted) return;

        window.clearTimeout(authFallbackTimer);
        setSession(currentSession);
        setUser(currentSession?.user || null);
        setLoading(false);
      } catch (err) {
        if (mounted) {
          window.clearTimeout(authFallbackTimer);
          setError(getErrorMessage(err));
          setLoading(false);
        }
      }
    }

    initializeAuth();

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        if (!mounted) return;

        if (event === 'PASSWORD_RECOVERY') {
          setAuthMode('reset');
          setError('');
          setSuccess('Choose a new password for your TimeMate account.');
        }

        setSession(newSession);
        setUser(newSession?.user || null);
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      window.clearTimeout(authFallbackTimer);
      subscription.unsubscribe();
    };
  }, []);



  const [searchText, setSearchText] = useState('');
  const [selectedCountryFilter, setSelectedCountryFilter] = useState('all');
  const [selectedActivityFilter, setSelectedActivityFilter] = useState('all');

  const [selectedCompanion, setSelectedCompanion] = useState(null);
  const [selectedConversation, setSelectedConversation] = useState(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [gesturePanel, setGesturePanel] = useState(null);
  const gestureStartRef = useRef(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);

  useEffect(() => {
    const onTouchStart = (event) => {
      if (!event.touches?.length) return;
      const touch = event.touches[0];
      gestureStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        at: Date.now(),
        target: event.target
      };
    };

    const onTouchEnd = (event) => {
      const start = gestureStartRef.current;
      gestureStartRef.current = null;
      if (!start || !event.changedTouches?.length || !user?.id || window.innerWidth > 900) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Date.now() - start.at > 700 || Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.3) return;

      const target = start.target instanceof Element ? start.target : null;
      if (target?.closest('input,textarea,select,[contenteditable="true"],.tm-chat-page,.tm-chat-window,.tm-chat-messages,.tm-social-feed,.tm-calendar-grid,[data-no-edge-swipe],.tm-gesture-panel')) return;

      if (gesturePanel === 'right') {
        if (dx > 55) setGesturePanel(null);
        return;
      }
      // Right-edge swipe opens the compact navigation drawer.
      if (start.x >= window.innerWidth - 72 && dx < 0) {
        setGesturePanel('right');
        setMobileMenuOpen(false);
        return;
      }

      // Center-screen horizontal swipes do not change tabs. Navigation is by dock/menu only.
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchend', onTouchEnd);
    };
  }, [user?.id, gesturePanel, activeTab]);


  const [publicLoginOpen, setPublicLoginOpen] = useState(true);
  const [activePublicInfo, setActivePublicInfo] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [authLoginType, setAuthLoginType] = useState('username');
  const [emailLoginNeedsUsername, setEmailLoginNeedsUsername] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [authMethod, setAuthMethod] = useState('login_id');
  const [mobileLoginMode, setMobileLoginMode] = useState('password');

  const [authForm, setAuthForm] = useState({
    fullName: '',
    loginId: '',
    countryCode: 'IN',
    timezone: countryTimezone('IN') || 'Asia/Kolkata',
    phone: '',
    email: '',
    password: '',
    dateOfBirth: '',
    city: '',
    region: '',
    gender: '',
    accountMode: 'customer'
  });

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    city: '',
    region: '',
    countryCode: 'IN',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
    dateOfBirth: '',
    gender: '',
    accountMode: 'customer'
  });

  const profilePhotoInputRef = useRef(null);
  const [showProfilePhotoViewer, setShowProfilePhotoViewer] = useState(false);
  const [profilePhotoDraft, setProfilePhotoDraft] = useState(null);
  const [profilePhotoFilter, setProfilePhotoFilter] = useState('none');
  const [profilePhotoZoom, setProfilePhotoZoom] = useState(1);
  const [profilePhotoOffset, setProfilePhotoOffset] = useState({ x: 0, y: 0 });
  const photoDragRef = useRef(null);
  const [profilePhotoSaving, setProfilePhotoSaving] = useState(false);

  const [profileSongTitle, setProfileSongTitle] = useState('');
  const [profileSongUrl, setProfileSongUrl] = useState('');
  const [profileSongAudioPath, setProfileSongAudioPath] = useState('');
  const [profileSongAudioFile, setProfileSongAudioFile] = useState(null);
  const [profileSongLoading, setProfileSongLoading] = useState(false);

  const [applicationForm, setApplicationForm] = useState({
    bio: '',
    city: '',
    hourlyRate: '',
    activities: []
  });
  const [activityDraft, setActivityDraft] = useState('');

  const [bookingForm, setBookingForm] = useState({
    startTime: '',
    endTime: '',
    location: '',
    notes: ''
  });

  const [messageText, setMessageText] = useState('');
  const [messageFile, setMessageFile] = useState(null);
  const [messageSending, setMessageSending] = useState(false);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const voiceRecorderRef = useRef(null);
  const voiceStreamRef = useRef(null);
  const voiceChunksRef = useRef([]);
  const messageFileInputRef = useRef(null);
  const [replyToMessage, setReplyToMessage] = useState(null);
  const [chatSearchText, setChatSearchText] = useState('');
  const [chatSearchResults, setChatSearchResults] = useState([]);
  const [chatSearchLoading, setChatSearchLoading] = useState(false);
  const [chatSearchDone, setChatSearchDone] = useState(false);
  const [showArchivedChats, setShowArchivedChats] = useState(false);
  const [socialPosts, setSocialPosts] = useState([]);
  const [socialPostDraft, setSocialPostDraft] = useState('');
  const [socialPostMediaFile, setSocialPostMediaFile] = useState(null);
  const [socialPostSongTitle, setSocialPostSongTitle] = useState('');
  const [socialPostSongUrl, setSocialPostSongUrl] = useState('');
  const [socialPostSongFile, setSocialPostSongFile] = useState(null);
  const [sharedMusicUrl, setSharedMusicUrl] = useState('');
  const [sharedMusicTitle, setSharedMusicTitle] = useState('');
  const [sharedMusicNotice, setSharedMusicNotice] = useState('');
  const [editingSocialPostId, setEditingSocialPostId] = useState(null);
  const [editSocialPostDraft, setEditSocialPostDraft] = useState('');
  const [socialCommentDrafts, setSocialCommentDrafts] = useState({});
  const [socialFeedLoading, setSocialFeedLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('share_target') !== 'music') return;

    const title = (params.get('title') || '').trim().slice(0, 120);
    const sharedText = (params.get('text') || '').trim();
    const embeddedUrl = sharedText.split(/\s+/).find((part) => part.startsWith('https://')) || '';
    const rawUrl = (params.get('url') || embeddedUrl).trim();

    if (rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== 'https:') throw new Error('Only secure HTTPS music links are supported.');
        setSharedMusicUrl(parsed.href);
        setSharedMusicTitle(title || sharedText.replace(parsed.href, '').trim().slice(0, 120));
        setSharedMusicNotice('Music shared from another app. Choose where you want to add it.');
      } catch {
        setSharedMusicNotice('This shared item did not contain a supported HTTPS music link.');
      }
    } else {
      setSharedMusicNotice('The sharing app did not provide a music link. Try Share from the music app again.');
    }

    window.history.replaceState({}, document.title, window.location.pathname);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadPlatformSettings() {
      const { data, error: settingsError } = await supabase
        .from('timemate_platform_settings')
        .select('settings')
        .eq('id', 1)
        .maybeSingle();

      if (cancelled) return;

      if (settingsError) {
        console.error('Could not load platform settings:', settingsError.message);
        setPlatformSettingsLoaded(true);
        return;
      }

      if (data?.settings) {
        setPlatformSettings((current) => ({ ...current, ...data.settings }));
      }
      setPlatformSettingsLoaded(true);
    }

    loadPlatformSettings();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (activeTab === 'feed' && user?.id && platformSettings.public_feed_enabled) loadSocialFeed();
  }, [activeTab, user?.id, platformSettings.public_feed_enabled]);

  useEffect(() => {
    let cancelled = false;

    async function loadProfileSong() {
      if (!user?.id) {
        setProfileSongTitle('');
        setProfileSongUrl('');
        setProfileSongAudioPath('');
        return;
      }

      const { data, error: songError } = await supabase
        .from('timemate_social_profiles')
        .select('profile_song_title, profile_song_url, profile_song_audio_path')
        .eq('user_id', user.id)
        .maybeSingle();

      if (cancelled) return;

      if (songError) {
        console.error('Could not load profile song:', songError.message);
        return;
      }

      setProfileSongTitle(data?.profile_song_title || '');
      setProfileSongUrl(data?.profile_song_url || '');
      setProfileSongAudioPath(data?.profile_song_audio_path || '');
    }

    loadProfileSong();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const enablePushNotifications = useCallback(async () => {
    if (!user?.id) {
      setError('Please log in before enabling notifications.');
      return;
    }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'denied') {
      setError('TimeMate notifications are blocked in your browser. Open the site settings from the address bar, change Notifications to Allow, reload TimeMate, then tap Enable push again.');
      return;
    }
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setError('Push notifications require a secure HTTPS connection. Open the official HTTPS TimeMate website and try again.');
      return;
    }
    setPushBusy(true);
    setError('');
    try {
      const token = await enableTimeMatePush();
      const { error: saveError } = await supabase.rpc('register_timemate_push_token', {
        p_token: token,
        p_platform: 'web',
        p_device_label: 'TimeMate Web'
      });
      if (saveError) throw saveError;
      try { localStorage.setItem('timemate-fcm-token', token); } catch { /* local storage may be unavailable */ }
      setPushEnabled(true);
      setSuccess(uiLanguage === 'hi' ? 'यह डिवाइस नोटिफ़िकेशन के लिए पंजीकृत है। वास्तविक डिलीवरी सुरक्षित sender सेटअप के बाद सक्रिय होगी।' : 'This device is registered and the secure push sender is configured. Send a test notification to verify delivery.');
    } catch (pushError) {
      console.error('Push notification setup failed:', pushError);
      const message = pushError?.message || 'Could not enable push notifications. Check browser permission and Firebase settings.';
      setError(message.includes('Notification permission was not granted')
        ? 'Notification permission was not granted. If you selected Block, open the site settings beside the address bar, set Notifications to Allow, reload TimeMate, and try again.'
        : message);
    } finally {
      setPushBusy(false);
    }
  }, [user?.id, uiLanguage]);

  async function sendTestPush() {
    if (!user?.id) return setError('Please log in before testing push notifications.');
    if (!pushEnabled) return setError(uiLanguage === 'hi' ? 'पहले इस डिवाइस पर नोटिफ़िकेशन चालू करें।' : 'Enable notifications on this device first.');
    setPushBusy(true);
    setError('');
    try {
      const { data, error } = await supabase.rpc('timemate_send_test_push');
      if (error) throw error;
      setSuccess(uiLanguage === 'hi' ? 'टेस्ट नोटिफ़िकेशन अनुरोध भेजा गया। इस डिवाइस पर जाँचें।' : 'Test notification request queued. Check this device.');
      return data;
    } catch (error) {
      setError(error?.message || 'Could not queue a push test.');
    } finally {
      setPushBusy(false);
    }
  }

  // Re-register the existing browser token after sign-in when permission was already granted.
  useEffect(() => {
    if (!user?.id || typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
      setPushEnabled(false);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const token = await enableTimeMatePush();
        if (cancelled) return;
        try { localStorage.setItem('timemate-fcm-token', token); } catch { /* local storage may be unavailable */ }
        const { error } = await supabase.rpc('register_timemate_push_token', {
          p_token: token,
          p_platform: 'web',
          p_device_label: 'TimeMate Web'
        });
        if (error) throw error;
        if (!cancelled) setPushEnabled(true);
      } catch (error) {
        if (!cancelled) setPushEnabled(false);
        console.warn('Could not restore this device push registration:', error?.message || error);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  // Foreground FCM messages are surfaced as native notifications too.
  useEffect(() => {
    if (!user?.id || !pushEnabled || typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
      return undefined;
    }
    let cancelled = false;
    let unsubscribe = () => {};
    listenTimeMatePush((payload) => {
      if (cancelled) return;
      const title = payload?.notification?.title || 'TimeMate';
      const body = payload?.notification?.body || 'You have a new update.';
      const notificationId = payload?.data?.notification_id || 'timemate-update';
      const url = payload?.data?.url || '/';
      navigator.serviceWorker?.ready
        .then((registration) => registration.showNotification(title, {
          body,
          icon: '/icons/icon-192.svg',
          badge: '/icons/icon-192.svg',
          tag: notificationId,
          data: { url }
        }))
        .catch((error) => console.warn('Could not show foreground push notification:', error));
    }).then((stopListening) => {
      if (cancelled) stopListening();
      else unsubscribe = stopListening;
    }).catch((error) => console.warn('Foreground push listener could not start:', error?.message || error));
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [user?.id, pushEnabled]);

  function setAppLanguage(language) {
    const next = APP_LANGUAGES.some((item) => item.code === language) ? language : 'en';
    setUiLanguage(next);
    try { localStorage.setItem('timemate-ui-language', next); } catch { /* storage may be unavailable */ }
    if (user?.id) {
      supabase.from('profiles').update({ preferred_language: next, updated_at: new Date().toISOString() }).eq('id', user.id)
        .then(({ error }) => { if (error) console.warn('Language preference was not saved to profile:', error.message); });
    }
  }

  const uiText = uiLanguage === 'hi'
    ? { explore: 'खोजें', feed: 'होम फ़ीड', connections: 'कनेक्शन', bookings: 'मेरी बुकिंग', chat: 'संदेश', apply: 'कम्पैनियन बनें', application: 'मेरा आवेदन', profile: 'मेरी प्रोफ़ाइल', settings: 'सेटिंग्स', refresh: 'रीफ़्रेश', calendar: 'बुकिंग कैलेंडर', schedule: 'समय-सारणी', localTime: 'बुकिंग आपके डिवाइस के स्थानीय समय के अनुसार दिखाई जाती हैं।', enablePush: 'पुश चालू करें', pushEnabled: 'डिवाइस पंजीकृत' }
    : { explore: 'Explore', feed: 'Home Feed', connections: 'Connections', bookings: 'My Bookings', chat: 'Messages', apply: 'Become a Companion', application: 'My Application', profile: 'My Profile', settings: 'Settings', refresh: 'Refresh', calendar: 'Booking Calendar', schedule: 'SCHEDULE', localTime: "Bookings are shown in your device's local timezone.", enablePush: 'Enable push', pushEnabled: 'Device registered' };

  const t = (english, hindi) => uiLanguage === 'hi' ? (hindi || languageDictionary[english] || english) : english;
  const languageDictionary = {"Explore":"खोजें","Home Feed":"होम फ़ीड","Connections":"कनेक्शन","My Bookings":"मेरी बुकिंग","Messages":"संदेश","Become a Companion":"कम्पैनियन बनें","My Application":"मेरा आवेदन","My Profile":"मेरी प्रोफ़ाइल","Settings":"सेटिंग्स","Refresh":"रीफ़्रेश","Booking Calendar":"बुकिंग कैलेंडर","Personal Settings":"व्यक्तिगत सेटिंग्स","Account & Website Activity":"खाता और वेबसाइट गतिविधि","Open My Profile":"मेरी प्रोफ़ाइल खोलें","Support Center":"सहायता केंद्र","Safety & Report a Concern":"सुरक्षा और शिकायत","Display Settings":"डिस्प्ले सेटिंग्स","App Language":"ऐप की भाषा","Language":"भाषा","Search":"खोजें","Search TimeMate users":"TimeMate उपयोगकर्ता खोजें","Filter by country":"देश के अनुसार फ़िल्टर करें","No bookings yet":"अभी कोई बुकिंग नहीं","Your booking requests will appear here.":"आपके बुकिंग अनुरोध यहाँ दिखाई देंगे।","No notifications":"कोई सूचना नहीं","Your updates will appear here.":"आपके अपडेट यहाँ दिखाई देंगे।","Notifications":"सूचनाएँ","Mark all read":"सभी को पढ़ा हुआ करें","Enable push":"पुश चालू करें","Push enabled":"पुश नोटिफ़िकेशन चालू हैं","Logout":"लॉग आउट","Save":"सेव करें","Cancel":"रद्द करें","Send":"भेजें","Delete":"हटाएँ","Profile":"प्रोफ़ाइल","Manage your personal information.":"अपनी व्यक्तिगत जानकारी प्रबंधित करें।","Start Date & Time":"शुरू होने की तारीख और समय","End Date & Time":"समाप्ति की तारीख और समय","Meeting location":"मिलने का स्थान","Send Booking Request":"बुकिंग अनुरोध भेजें","Incoming requests":"आने वाले अनुरोध","My connections":"मेरे कनेक्शन","Sent requests":"भेजे गए अनुरोध","Accept":"स्वीकार करें","Decline":"अस्वीकार करें","Connected":"जुड़ गए","Connect":"कनेक्ट करें","Subject":"विषय","Category":"श्रेणी","Message":"संदेश","Submit Support Ticket":"सहायता अनुरोध भेजें","My Support Requests":"मेरे सहायता अनुरोध","Website Theme":"वेबसाइट थीम","Dark":"डार्क","Light":"लाइट","Save Profile Song":"प्रोफ़ाइल गीत सेव करें","Open Song Link":"गीत लिंक खोलें","Photo Filters":"फ़ोटो फ़िल्टर","Reset Photo":"फ़ोटो रीसेट करें","Center":"केंद्र","Original":"मूल","Loading...":"लोड हो रहा है…","Saving...":"सेव हो रहा है…","Submitting…":"जमा हो रहा है…","Please try again.":"कृपया फिर से प्रयास करें।","Sign In":"साइन इन","Sign Up":"साइन अप","Already have an account?":"क्या आपका पहले से खाता है?","Don't have an account?":"क्या आपका खाता नहीं है?","Use Email Login":"ईमेल से लॉगिन करें","By continuing, you agree to use TimeMate responsibly.":"आगे बढ़कर, आप TimeMate का जिम्मेदारी से उपयोग करने के लिए सहमत हैं।","TimeMate is intended for adults aged 18 and above.":"TimeMate केवल 18 वर्ष और उससे अधिक आयु के वयस्कों के लिए है।","Welcome back":"वापसी पर स्वागत है","Create your account":"अपना खाता बनाएँ","Reset your password":"पासवर्ड रीसेट करें","Choose a new password":"नया पासवर्ड चुनें","Sign in with your Username and password.":"अपने यूज़रनेम और पासवर्ड से लॉगिन करें।","Join TimeMate and discover new experiences.":"TimeMate से जुड़ें और नए अनुभव पाएँ।","Mobile Number":"मोबाइल नंबर","Mobile Number (with country code)":"मोबाइल नंबर (देश कोड सहित)","Email Address":"ईमेल पता","Password":"पासवर्ड","Create Password (minimum 8 characters)":"पासवर्ड बनाएँ (कम से कम 8 अक्षर)","Password (minimum 8 characters)":"पासवर्ड (कम से कम 8 अक्षर)","Enter your password":"अपना पासवर्ड दर्ज करें","Create a strong password":"मज़बूत पासवर्ड बनाएँ","Your city":"आपका शहर","Country":"देश","City":"शहर","Gender":"लिंग","Select your gender":"अपना लिंग चुनें","Date of Birth":"जन्म तिथि","How would you like to use TimeMate?":"आप TimeMate का उपयोग कैसे करना चाहते हैं?","Customer — Find and book companions":"ग्राहक — साथी खोजें और बुक करें","Companion — Offer your time and services":"कम्पैनियन — अपना समय और सेवाएँ दें","Both — Use both experiences":"दोनों — दोनों सुविधाओं का उपयोग करें","Please wait...":"कृपया प्रतीक्षा करें…","Create Mobile Account":"मोबाइल खाता बनाएँ","Create Email Account":"ईमेल खाता बनाएँ","Login with Password":"पासवर्ड से लॉगिन करें","Email + Password":"ईमेल + पासवर्ड","Mobile + Password":"मोबाइल + पासवर्ड","Forgot password?":"पासवर्ड भूल गए?","Use your registered, verified mobile number with country code. Sign in directly with your password — no OTP.":"देश कोड सहित अपना पंजीकृत और सत्यापित मोबाइल नंबर उपयोग करें। बिना OTP के सीधे पासवर्ड से लॉगिन करें।","Create your account with this mobile number and password. Use country code.":"इस मोबाइल नंबर और पासवर्ड से अपना खाता बनाएँ। देश कोड अवश्य जोड़ें।","Previous month":"पिछला महीना","Next month":"अगला महीना","Scheduled booking on this date":"इस तारीख पर बुकिंग निर्धारित है","Booking details":"बुकिंग विवरण","Booking status":"बुकिंग स्थिति","Pending":"लंबित","Confirmed":"पुष्टि हो गई","Rejected":"अस्वीकार","Cancelled":"रद्द","Completed":"पूरी हुई","Search messages":"संदेश खोजें","Type a message...":"संदेश लिखें…","Reply":"जवाब दें","Forward":"फ़ॉरवर्ड करें","Report":"रिपोर्ट करें","Block user":"यूज़र को ब्लॉक करें","Online":"ऑनलाइन","Last seen":"अंतिम बार सक्रिय","No messages yet":"अभी कोई संदेश नहीं","Write a comment...":"कमेंट लिखें…","Create post":"पोस्ट बनाएँ","What's on your mind?":"आपके मन में क्या है?","Like":"पसंद करें","Comment":"कमेंट","Share":"शेयर करें","Edit":"संपादित करें","Delete post":"पोस्ट हटाएँ","Edit Profile":"प्रोफ़ाइल संपादित करें","Full Name":"पूरा नाम","Bio":"परिचय","Interests":"रुचियाँ","Looking For":"क्या खोज रहे हैं","Save Profile":"प्रोफ़ाइल सेव करें","Upload Photo":"फ़ोटो अपलोड करें","Change Photo":"फ़ोटो बदलें","Owner Dashboard":"ओनर डैशबोर्ड","Users":"यूज़र","Manage Users":"यूज़र प्रबंधित करें","Disable Account":"खाता बंद करें","Enable Account":"खाता चालू करें","Account Status":"खाते की स्थिति","Verification":"सत्यापन","Approve":"मंज़ूर करें","Reject":"अस्वीकार करें","Preparing your experience...":"आपका अनुभव तैयार किया जा रहा है…","meaningful moments.":"यादगार पल।","Safety-focused platform":"सुरक्षा को प्राथमिकता देने वाला प्लेटफ़ॉर्म","Community of adults 18+":"18+ वयस्कों का समुदाय","Simple booking experience":"आसान बुकिंग अनुभव","Create Login ID":"लॉगिन आईडी बनाएँ","3–30 characters. Use letters, numbers, dots or hyphens. This ID stays separate from your display name and mobile number.":"3–30 अक्षर। अक्षर, अंक, डॉट या हाइफ़न इस्तेमाल करें। यह आईडी आपके नाम और मोबाइल नंबर से अलग रहेगी।","Male":"पुरुष","Female":"महिला","Other":"अन्य","Prefer not to say":"बताना नहीं चाहते","Time Zone":"समय क्षेत्र","Select your city time zone":"अपने शहर का समय क्षेत्र चुनें","Choose the time zone used in your city so booking times are accurate.":"बुकिंग का समय सही दिखाने के लिए अपने शहर का समय क्षेत्र चुनें।","Login ID":"लॉगिन आईडी","Use your own Login ID and password. Your mobile number is not your account ID.":"अपनी लॉगिन आईडी और पासवर्ड इस्तेमाल करें। आपका मोबाइल नंबर अकाउंट आईडी नहीं है।","Recovery Email Address":"रिकवरी ईमेल पता","Mobile Number (optional, with country code)":"मोबाइल नंबर (वैकल्पिक, देश कोड सहित)","Verified Email Address":"सत्यापित ईमेल पता","New Password":"नया पासवर्ड","Confirm New Password":"नए पासवर्ड की पुष्टि करें","Login ID + Password":"लॉगिन आईडी + पासवर्ड","Account access uses your registered email and password.":"अकाउंट में प्रवेश के लिए आपका पंजीकृत ईमेल और पासवर्ड इस्तेमाल होता है।","TimeMate is under maintenance":"TimeMate का रखरखाव चल रहा है","We are making improvements. Please check back soon.":"हम सुधार कर रहे हैं। कृपया थोड़ी देर बाद फिर देखें।","Sign Out":"साइन आउट","All features":"सभी सुविधाएँ","Explore every section":"हर सेक्शन देखें","Current":"वर्तमान","Account & preferences":"अकाउंट और प्राथमिकताएँ","Settings & preferences":"सेटिंग्स और प्राथमिकताएँ","Enable notifications":"नोटिफ़िकेशन चालू करें","Log out":"लॉग आउट","TimeMate · Connect. Explore. Enjoy.":"TimeMate · जुड़ें। खोजें। आनंद लें।","TIMEMATE COMMUNITY":"TIMEMATE समुदाय","Your":"आपकी","Home Feed.":"होम फ़ीड।","Share a moment, meet people and discover the TimeMate community.":"अपने पल साझा करें, लोगों से मिलें और TimeMate समुदाय को जानें।","Music received from another app":"दूसरे ऐप से संगीत प्राप्त हुआ","Dismiss":"हटाएँ","Your browser does not support audio playback.":"आपका ब्राउज़र ऑडियो चलाने का समर्थन नहीं करता।","All countries":"सभी देश","Filter by activity":"गतिविधि के अनुसार फ़िल्टर करें","All activities":"सभी गतिविधियाँ","Explore Companions":"कम्पैनियन खोजें","Companion":"कम्पैनियन","/ hour":"/ घंटा","OWNER ONLY · USER RECORD":"केवल ओनर · यूज़र रिकॉर्ड","Full name":"पूरा नाम","Account type":"अकाउंट का प्रकार","Date of birth":"जन्म तिथि","Account status":"अकाउंट की स्थिति","Joined":"जुड़े","User ID":"यूज़र आईडी","Looking for":"क्या खोज रहे हैं","Request a Booking":"बुकिंग अनुरोध करें","Meeting Location":"मिलने का स्थान","Additional Notes":"अतिरिक्त जानकारी","Payments & Wallet":"भुगतान और वॉलेट","View verified customer payments, companion earnings, wallet activity and payout requests.":"सत्यापित ग्राहक भुगतान, कम्पैनियन की कमाई, वॉलेट गतिविधि और निकासी अनुरोध देखें।","Payment History":"भुगतान इतिहास","No verified payment records are available for this account yet.":"इस अकाउंट के लिए अभी कोई सत्यापित भुगतान रिकॉर्ड उपलब्ध नहीं है।","Companion Wallet & Payouts":"कम्पैनियन वॉलेट और निकासी","Your available balance comes from verified customer payments, less payout holds. Earnings are released after both sides confirm booking completion. Payouts are reviewed by the Owner. Never enter bank passwords, OTPs or card details.":"आपका उपलब्ध बैलेंस सत्यापित ग्राहक भुगतानों से बनता है, जिसमें लंबित निकासी रोकी जाती है। दोनों पक्षों द्वारा बुकिंग पूरी होने की पुष्टि के बाद कमाई जारी होती है। निकासी की समीक्षा ओनर करते हैं। बैंक पासवर्ड, OTP या कार्ड विवरण कभी दर्ज न करें।","Available wallet balance":"उपलब्ध वॉलेट बैलेंस","Eligible balance for payout request":"निकासी अनुरोध के लिए उपलब्ध बैलेंस","Pending booking earnings":"लंबित बुकिंग कमाई","Awaiting booking completion confirmation":"बुकिंग पूरी होने की पुष्टि का इंतज़ार","Requested amount (INR)":"अनुरोधित राशि (INR)","UPI ID (bank payouts will be enabled with RazorpayX)":"UPI आईडी (बैंक निकासी RazorpayX से उपलब्ध होगी)","Wallet Activity":"वॉलेट गतिविधि","Verified booking earnings will appear here after customer payment and completion.":"ग्राहक भुगतान और बुकिंग पूरी होने के बाद सत्यापित कमाई यहाँ दिखाई देगी।","My Payout Requests":"मेरे निकासी अनुरोध","No payout requests submitted yet.":"अभी तक कोई निकासी अनुरोध नहीं भेजा गया।","Meeting location:":"मिलने का स्थान:","Customer notes:":"ग्राहक की जानकारी:","Awaiting your completion confirmation":"आपकी पूर्णता पुष्टि का इंतज़ार","Waiting for the companion to mark this service complete.":"कम्पैनियन द्वारा सेवा पूरी चिह्नित करने का इंतज़ार।","Completion submitted · Waiting for customer confirmation":"पूर्णता भेज दी गई · ग्राहक की पुष्टि का इंतज़ार","Payment received:":"भुगतान प्राप्त हुआ:","YOUR COMMUNITY":"आपका समुदाय","Manage connection requests and people you have connected with.":"कनेक्शन अनुरोध और जुड़े हुए लोगों को प्रबंधित करें।","You have no new connection requests.":"आपके पास कोई नया कनेक्शन अनुरोध नहीं है।","Accepted connections will appear here.":"स्वीकार किए गए कनेक्शन यहाँ दिखाई देंगे।","No pending sent requests.":"भेजे गए कोई लंबित अनुरोध नहीं हैं।","Full Profile Access Requests":"पूरी प्रोफ़ाइल देखने के अनुरोध","No pending full-profile requests.":"पूरी प्रोफ़ाइल के कोई लंबित अनुरोध नहीं हैं।","Requests permission to view your full profile, posts and updates.":"आपकी पूरी प्रोफ़ाइल, पोस्ट और अपडेट देखने की अनुमति माँग रहे हैं।","Full profile access is active":"पूरी प्रोफ़ाइल की अनुमति सक्रिय है","You can revoke this member's access anytime.":"आप इस सदस्य की अनुमति कभी भी वापस ले सकते हैं।","Member Profile":"सदस्य की प्रोफ़ाइल","About":"परिचय","Posts & updates":"पोस्ट और अपडेट","Loading posts…":"पोस्ट लोड हो रही हैं…","No posts shared yet.":"अभी कोई पोस्ट साझा नहीं की गई।","Posts and updates are locked":"पोस्ट और अपडेट लॉक हैं","Ask this member for permission to view their complete profile and posts.":"इस सदस्य से उनकी पूरी प्रोफ़ाइल और पोस्ट देखने की अनुमति माँगें।","Access request pending":"अनुमति अनुरोध लंबित है","Request declined":"अनुरोध अस्वीकार किया गया","Private Messages":"निजी संदेश","People":"लोग","No active members found. Try another name or city.":"कोई सक्रिय सदस्य नहीं मिला। कोई दूसरा नाम या शहर खोजें।","Request sent":"अनुरोध भेज दिया गया","Chats":"चैट","No chats yet":"अभी कोई चैट नहीं","Search a member above and send a connection request. Chat starts after acceptance.":"ऊपर किसी सदस्य को खोजकर कनेक्शन अनुरोध भेजें। स्वीकार होने के बाद चैट शुरू होगी।","Your conversations":"आपकी बातचीत","Select a chat from the left, or search for a TimeMate member above to connect.":"बाईं ओर चैट चुनें या जुड़ने के लिए ऊपर TimeMate सदस्य खोजें।","Private chat":"निजी चैट","Block":"ब्लॉक करें","↗ Forwarded":"↗ फ़ॉरवर्ड किया गया","MESSAGE ACTIONS":"मैसेज विकल्प","Manage message":"मैसेज प्रबंधित करें","Choose what you want to do with this message.":"इस मैसेज के लिए कार्रवाई चुनें।","SELECTED MESSAGE":"चुना गया मैसेज","ADD A REACTION":"रिएक्शन जोड़ें","Edit message":"मैसेज संपादित करें","Correct a typo or update your text":"टाइपो सुधारें या अपना टेक्स्ट अपडेट करें","Send this text to a connection":"यह टेक्स्ट किसी कनेक्शन को भेजें","Reply to this message":"इस मैसेज का जवाब दें","Delete for me":"मेरे लिए हटाएँ","Remove it only from your chat":"इसे केवल अपनी चैट से हटाएँ","Delete for everyone":"सभी के लिए हटाएँ","Remove your message for both people":"अपना मैसेज दोनों लोगों की चैट से हटाएँ","Companion Profile Photo":"कम्पैनियन प्रोफ़ाइल फ़ोटो","No photo uploaded":"कोई फ़ोटो अपलोड नहीं की गई","Use a clear photo of yourself. JPG, PNG or WEBP, maximum 5 MB.":"अपनी साफ़ फ़ोटो इस्तेमाल करें। JPG, PNG या WEBP, अधिकतम 5 MB।","About You":"आपके बारे में","Your City":"आपका शहर","Activities You Offer":"आपकी उपलब्ध गतिविधियाँ","Hourly Rate":"प्रति घंटे की दर","Activities":"गतिविधियाँ","Submitted":"जमा किया गया","Identity Verification":"पहचान सत्यापन","Your document is private and visible only to you and the authorized Owner.":"आपका दस्तावेज़ निजी है और केवल आपको तथा अधिकृत ओनर को दिखाई देता है।","Latest submission:":"नवीनतम सबमिशन:","Accepted: JPG, PNG, WEBP or PDF · Maximum 10 MB":"स्वीकार्य: JPG, PNG, WEBP या PDF · अधिकतम 10 MB","Submit for Verification":"सत्यापन के लिए जमा करें","Your document is under Owner review. You can submit another document after this review is complete.":"आपका दस्तावेज़ ओनर की समीक्षा में है। समीक्षा पूरी होने के बाद आप दूसरा दस्तावेज़ जमा कर सकते हैं।","Your identity has been verified by TimeMate.":"TimeMate द्वारा आपकी पहचान सत्यापित की गई है।","Your last verification was rejected. Please submit a clear, valid document again.":"आपका पिछला सत्यापन अस्वीकार हुआ। कृपया दोबारा साफ़ और मान्य दस्तावेज़ जमा करें।","Tap your photo to view it. Edit option appears after opening.":"फ़ोटो देखने के लिए उस पर टैप करें। खोलने के बाद एडिट विकल्प दिखेगा।","Profile Photo":"प्रोफ़ाइल फ़ोटो","Your TimeMate display picture":"आपकी TimeMate डिस्प्ले फ़ोटो","Edit Profile Photo":"प्रोफ़ाइल फ़ोटो संपादित करें","Crop to a square, zoom in or out, and apply a filter.":"फ़ोटो को चौकोर काटें, ज़ूम करें और फ़िल्टर लगाएँ।","Photo ko preview ke andar ungli se pakadkar upar, niche, daye ya baye move karein.":"फ़ोटो को प्रीव्यू में उंगली से पकड़कर ऊपर, नीचे, दाएँ या बाएँ ले जाएँ।","Email Address (Optional)":"ईमेल पता (वैकल्पिक)","Account Mode":"अकाउंट मोड","You can change this choice anytime. Companion features remain subject to verification and approval.":"आप यह विकल्प कभी भी बदल सकते हैं। कम्पैनियन सुविधाओं के लिए सत्यापन और स्वीकृति लागू रहेगी।","Select the time zone for your city. This is used to display booking times correctly.":"अपने शहर का समय क्षेत्र चुनें। इससे बुकिंग का समय सही दिखेगा।","State / Region":"राज्य / क्षेत्र","Use for profile song":"प्रोफ़ाइल गीत के रूप में इस्तेमाल करें","Add a song link that represents you. It will be saved with your social profile.":"अपने व्यक्तित्व को दर्शाने वाला गीत लिंक जोड़ें। यह आपकी सोशल प्रोफ़ाइल में सेव होगा।","Song Title":"गीत का नाम","Song Link (HTTPS)":"गीत लिंक (HTTPS)","Or Upload Music From Your Device (maximum 15 MB)":"या अपने डिवाइस से संगीत अपलोड करें (अधिकतम 15 MB)","Manage your TimeMate account experience and display preferences. These choices are saved on this device.":"अपने TimeMate अकाउंट और डिस्प्ले प्राथमिकताएँ प्रबंधित करें। ये विकल्प इस डिवाइस पर सेव होंगे।","English":"अंग्रेज़ी","हिन्दी":"हिन्दी","Update your personal details, profile photo and profile song from your profile page.":"अपनी प्रोफ़ाइल से व्यक्तिगत जानकारी, फ़ोटो और प्रोफ़ाइल गीत अपडेट करें।","Your bookings, messages and account activity remain protected by your TimeMate account permissions.":"आपकी बुकिंग, संदेश और अकाउंट गतिविधि TimeMate की अनुमतियों से सुरक्षित रहती है।","Send a request to the TimeMate team and track replies from the Owner.":"TimeMate टीम को अनुरोध भेजें और ओनर के जवाब देखें।","General":"सामान्य","Account":"अकाउंट","Payment":"भुगतान","Safety":"सुरक्षा","Technical issue":"तकनीकी समस्या","You have not submitted any support tickets yet.":"आपने अभी तक कोई सहायता अनुरोध नहीं भेजा।","TimeMate Owner reply":"TimeMate ओनर का जवाब","Report unsafe behaviour or a concern about a companion. Share factual details; urgent danger should be reported to local emergency services.":"असुरक्षित व्यवहार या कम्पैनियन से जुड़ी चिंता की रिपोर्ट करें। तथ्य साझा करें; तत्काल खतरे में स्थानीय आपातकालीन सेवाओं से संपर्क करें।","Companion to report":"जिस कम्पैनियन की रिपोर्ट करनी है","Select a companion":"कम्पैनियन चुनें","Concern type":"समस्या का प्रकार","Harassment":"उत्पीड़न","Fake profile":"नकली प्रोफ़ाइल","Unsafe behaviour":"असुरक्षित व्यवहार","Scam or fraud":"धोखाधड़ी","Inappropriate content":"अनुचित सामग्री","Describe what happened":"बताएँ कि क्या हुआ","My Safety Reports":"मेरी सुरक्षा रिपोर्ट","You have not submitted any safety reports.":"आपने अभी तक कोई सुरक्षा रिपोर्ट नहीं भेजी।","Owner update":"ओनर अपडेट","Use device setting":"डिवाइस सेटिंग इस्तेमाल करें","Accent Colour":"एक्सेंट रंग","Font Size":"फ़ॉन्ट आकार","Small":"छोटा","Medium":"मध्यम","Large":"बड़ा","Layout Spacing":"लेआउट स्पेसिंग","Comfortable":"आरामदायक","Compact":"कॉम्पैक्ट","Display preferences apply across the TimeMate website on this device. They do not change other members' settings.":"डिस्प्ले प्राथमिकताएँ इस डिवाइस पर पूरी TimeMate वेबसाइट पर लागू होंगी। इससे दूसरे सदस्यों की सेटिंग नहीं बदलेगी।","TIMEMATE · FOUNDER CONTROL CENTER":"TIMEMATE · संस्थापक नियंत्रण केंद्र","Manage your platform, review activity and control your business from one place.":"अपने प्लेटफ़ॉर्म को प्रबंधित करें, गतिविधि देखें और एक ही जगह से व्यवसाय नियंत्रित करें।","Owner access":"ओनर एक्सेस","BUSINESS MANAGEMENT":"व्यवसाय प्रबंधन","Founder controls":"संस्थापक नियंत्रण","Financial settings and payout approvals are reserved for your Owner account.":"वित्तीय सेटिंग्स और निकासी स्वीकृति केवल आपके ओनर अकाउंट के लिए हैं।","BUSINESS OVERVIEW":"व्यवसाय का सारांश","Here is the current live activity available from your connected database.":"आपके जुड़े डेटाबेस में उपलब्ध वर्तमान गतिविधि यहाँ है।","Live database summary":"लाइव डेटाबेस सारांश","Total registered users":"कुल पंजीकृत यूज़र","Profiles currently loaded":"अभी लोड की गई प्रोफ़ाइलें","Companion applications":"कम्पैनियन आवेदन","Total bookings":"कुल बुकिंग","Booking records currently loaded":"अभी लोड किए गए बुकिंग रिकॉर्ड","Not connected":"कनेक्ट नहीं है","Payment engine setup pending · No fake revenue shown":"भुगतान सिस्टम सेटअप लंबित · नकली कमाई नहीं दिखाई जाती","Pending identity checks":"लंबित पहचान जाँच","Documents awaiting Owner review":"ओनर की समीक्षा का इंतज़ार करते दस्तावेज़","Open support tickets":"खुले सहायता अनुरोध","Member requests needing attention":"ध्यान देने योग्य सदस्य अनुरोध","Active safety reports":"सक्रिय सुरक्षा रिपोर्ट","Reports still under review":"समीक्षा में मौजूद रिपोर्ट","Pending payout requests":"लंबित निकासी अनुरोध","Manual requests awaiting review":"मैन्युअल समीक्षा के इंतज़ार में अनुरोध","Review new applications and account status.":"नए आवेदन और अकाउंट की स्थिति देखें।","No companion applications found.":"कोई कम्पैनियन आवेदन नहीं मिला।","Latest booking activity from the database.":"डेटाबेस की नवीनतम बुकिंग गतिविधि।","No booking records found.":"कोई बुकिंग रिकॉर्ड नहीं मिला।","Business systems status":"व्यवसाय सिस्टम की स्थिति","Owner tools currently available in this dashboard. Payment collection and automated transfers still require a payment provider integration.":"इस डैशबोर्ड में उपलब्ध ओनर टूल। भुगतान लेना और ऑटोमैटिक ट्रांसफर के लिए भुगतान प्रदाता इंटीग्रेशन अभी आवश्यक है।","Registered users":"पंजीकृत यूज़र","Profiles currently available in TimeMate.":"TimeMate में अभी उपलब्ध प्रोफ़ाइलें।","Name":"नाम","Account ID":"अकाउंट आईडी","Owner actions":"ओनर की कार्रवाइयाँ","Companion management":"कम्पैनियन प्रबंधन","Approve, reject or suspend companion applications.":"कम्पैनियन आवेदन स्वीकृत, अस्वीकार या निलंबित करें।","Applicant":"आवेदक","Hourly rate":"प्रति घंटे की दर","Status":"स्थिति","Identity verification queue":"पहचान सत्यापन कतार","Private documents submitted by companions for Owner review.":"ओनर की समीक्षा के लिए कम्पैनियन द्वारा जमा निजी दस्तावेज़।","No identity verification submissions yet.":"अभी तक कोई पहचान सत्यापन दस्तावेज़ जमा नहीं हुआ।","Booking management":"बुकिंग प्रबंधन","Current booking records. Payment status will be connected with the payment engine.":"वर्तमान बुकिंग रिकॉर्ड। भुगतान की स्थिति भुगतान सिस्टम से जोड़ी जाएगी।","Customer":"ग्राहक","Amount":"राशि","Date":"तारीख","Platform Settings":"प्लेटफ़ॉर्म सेटिंग्स","Control TimeMate website behaviour. Changes are saved securely to Supabase.":"TimeMate वेबसाइट का व्यवहार नियंत्रित करें। बदलाव सुरक्षित रूप से Supabase में सेव होते हैं।","Loading saved platform settings…":"सेव की गई प्लेटफ़ॉर्म सेटिंग्स लोड हो रही हैं…","General Website":"सामान्य वेबसाइट","Website Name":"वेबसाइट का नाम","Support Email":"सहायता ईमेल","Access & Availability":"एक्सेस और उपलब्धता","Community & Trust":"समुदाय और भरोसा","Display & Appearance":"डिस्प्ले और रूप-रंग","Primary Accent Colour":"मुख्य एक्सेंट रंग","Default Member Home Page":"सदस्य का डिफ़ॉल्ट होम पेज","These options control the appearance and first screen shown to members. Changes apply after saving and refreshing the website.":"ये विकल्प सदस्यों को दिखने वाले रूप और पहले पेज को नियंत्रित करते हैं। सेव और रिफ़्रेश करने के बाद बदलाव लागू होंगे।","Activities & Categories":"गतिविधियाँ और श्रेणियाँ","Manage the activities companions can select in their applications.":"कम्पैनियन अपने आवेदन में जो गतिविधियाँ चुन सकते हैं, उन्हें प्रबंधित करें।","How do I book a companion?":"मैं कम्पैनियन की बुकिंग कैसे करूँ?","Open my bookings":"मेरी बुकिंग खोलें","How do I update my profile?":"मैं अपनी प्रोफ़ाइल कैसे अपडेट करूँ?","TimeMate AI":"TimeMate AI","Your app guide":"आपका ऐप गाइड","Hello! I’m your TimeMate AI.":"नमस्ते! मैं आपका TimeMate AI हूँ।","Ask me how to use TimeMate. You can type or use the microphone.":"TimeMate इस्तेमाल करने के बारे में पूछें। आप टाइप कर सकते हैं या माइक्रोफ़ोन इस्तेमाल कर सकते हैं।","Thinking…":"सोच रहा हूँ…","AI answers may be imperfect. Sensitive actions always need confirmation.":"AI के जवाब हमेशा सही हों, यह ज़रूरी नहीं। संवेदनशील कार्रवाइयों के लिए पुष्टि आवश्यक है।","Ask TimeMate anything…":"TimeMate से कुछ भी पूछें…","Read this reply aloud":"यह जवाब बोलकर सुनें","Read latest reply aloud":"नवीनतम जवाब बोलकर सुनें","Stop speaking":"बोलना बंद करें","Close assistant":"असिस्टेंट बंद करें","Voice playback is not supported in this browser.":"इस ब्राउज़र में आवाज़ चलाने की सुविधा उपलब्ध नहीं है।","Voice input is not supported in this browser. Please use Chrome or type your message.":"इस ब्राउज़र में आवाज़ से लिखने की सुविधा नहीं है। Chrome इस्तेमाल करें या संदेश टाइप करें।","Voice message captured. Press Send when ready.":"आवाज़ से संदेश दर्ज हो गया। तैयार होने पर भेजें।","Microphone could not hear you. Check microphone permission and try again.":"माइक्रोफ़ोन आपकी आवाज़ नहीं सुन पाया। अनुमति जाँचें और फिर प्रयास करें।","Listening… Speak now.":"सुन रहा हूँ… अब बोलें।","Could not start the microphone. Please try again.":"माइक्रोफ़ोन शुरू नहीं हो सका। फिर प्रयास करें।","Please sign in to use your personal AI assistant.":"अपने AI असिस्टेंट का उपयोग करने के लिए साइन इन करें।","AI service is not connected yet. Please ask the TimeMate Owner to finish AI setup.":"AI सेवा अभी कनेक्ट नहीं है। TimeMate ओनर से AI सेटअप पूरा करने को कहें।","Send message":"संदेश भेजें","Open TimeMate AI Assistant":"TimeMate AI असिस्टेंट खोलें","AI Help":"AI सहायता","Add a new activity":"नई गतिविधि जोड़ें","Add Category":"श्रेणी जोड़ें","Maximum 40 categories. Category names are saved in the existing secure platform settings record.":"अधिकतम 40 श्रेणियाँ। श्रेणी के नाम मौजूदा सुरक्षित प्लेटफ़ॉर्म सेटिंग्स में सेव होते हैं।","Active activities":"सक्रिय गतिविधियाँ","Save Activity Categories":"गतिविधि श्रेणियाँ सेव करें","Review member requests, reply, set priority and track resolution.":"सदस्यों के अनुरोध देखें, जवाब दें, प्राथमिकता तय करें और समाधान की स्थिति ट्रैक करें।","Refresh tickets":"टिकट रीफ़्रेश करें","No support tickets have been submitted yet.":"अभी तक कोई सहायता टिकट जमा नहीं किया गया।","Low":"कम","Normal":"सामान्य","High":"उच्च","Urgent":"तत्काल","Open":"खुला","In progress":"प्रगति में","Resolved":"हल किया गया","Closed":"बंद","Previous Owner reply":"ओनर का पिछला जवाब","Reply to member":"सदस्य को जवाब दें","Send reply":"जवाब भेजें","Mark resolved":"हल हुआ चिह्नित करें","Revenue & Finance":"राजस्व और वित्त","Verified Razorpay payments, platform commission and companion earnings.":"सत्यापित Razorpay भुगतान, प्लेटफ़ॉर्म कमीशन और कम्पैनियन की कमाई।","Verified Razorpay payments":"सत्यापित Razorpay भुगतान","Snapshot rate saved per booking":"हर बुकिंग के लिए सेव की गई दर","Companion net earnings":"कम्पैनियन की शुद्ध कमाई","Net companion share after commission; available after completion":"कमीशन के बाद कम्पैनियन का हिस्सा; बुकिंग पूरी होने पर उपलब्ध","Current commission rate":"वर्तमान कमीशन दर","Applies to new payment orders":"नए भुगतान ऑर्डर पर लागू","Total booking value":"कुल बुकिंग मूल्य","Completed booking value":"पूरी हुई बुकिंग का मूल्य","Pending booking value":"लंबित बुकिंग का मूल्य","Confirmed booking value":"पुष्ट बुकिंग का मूल्य","Commission settings":"कमीशन सेटिंग्स","Change the rate for future payment orders only. Existing bookings keep their saved commission snapshot.":"यह दर केवल भविष्य के भुगतान ऑर्डर के लिए बदलें। मौजूदा बुकिंग की सेव की गई कमीशन दर नहीं बदलेगी।","Save commission":"कमीशन सेव करें","Booking status summary":"बुकिंग स्थिति सारांश","Payment & commission status":"भुगतान और कमीशन की स्थिति","These totals come from server-verified Razorpay payment records. Refunds are not yet automated; review refund requests separately before making manual gateway refunds.":"ये कुल आँकड़े सर्वर द्वारा सत्यापित Razorpay भुगतान रिकॉर्ड से आते हैं। रिफंड अभी ऑटोमैटिक नहीं हैं; मैन्युअल रिफंड से पहले अनुरोध अलग से जाँचें।","Collected payments":"प्राप्त भुगतान","Recorded refunds":"दर्ज रिफंड","Not integrated yet":"अभी इंटीग्रेट नहीं है","A customer payment is captured after booking confirmation. Companion funds remain pending until both parties confirm completion; only then are they available for payout.":"बुकिंग की पुष्टि के बाद ग्राहक का भुगतान लिया जाता है। दोनों पक्षों की पूर्णता पुष्टि तक कम्पैनियन की राशि लंबित रहती है; उसके बाद ही निकासी के लिए उपलब्ध होती है।","Recent booking ledger":"हाल की बुकिंग लेज़र","No booking records available.":"कोई बुकिंग रिकॉर्ड उपलब्ध नहीं है।","Booking date":"बुकिंग की तारीख","Companion Wallet Payouts":"कम्पैनियन वॉलेट निकासी","Review requests backed by reserved wallet funds. Complete supported transfer and save its reference.":"आरक्षित वॉलेट राशि से समर्थित अनुरोधों की समीक्षा करें। उपलब्ध ट्रांसफर पूरा करें और उसका रेफ़रेंस सेव करें।","Refresh payout requests":"निकासी अनुरोध रीफ़्रेश करें","Only verified wallet balances can be requested. Owner must complete the external transfer through an approved payout provider and record the transaction reference. Automated bank payouts are not enabled.":"केवल सत्यापित वॉलेट बैलेंस की निकासी माँगी जा सकती है। ओनर को स्वीकृत भुगतान प्रदाता के माध्यम से बाहरी ट्रांसफर पूरा करके ट्रांज़ैक्शन रेफ़रेंस दर्ज करना होगा। ऑटोमैटिक बैंक निकासी चालू नहीं है।","No payout requests have been submitted.":"कोई निकासी अनुरोध जमा नहीं किया गया।","Owner note":"ओनर नोट","External payment reference (required to mark paid)":"बाहरी भुगतान रेफ़रेंस (भुगतान चिह्नित करने के लिए आवश्यक)","Mark Paid":"भुगतान पूरा चिह्नित करें","Safety & Verification":"सुरक्षा और सत्यापन","Review identity checks and member safety reports. Use suspension controls carefully and investigate before taking action.":"पहचान जाँच और सदस्य सुरक्षा रिपोर्ट देखें। निलंबन नियंत्रण सावधानी से इस्तेमाल करें और कार्रवाई से पहले जाँच करें।","Refresh safety data":"सुरक्षा डेटा रीफ़्रेश करें","No identity verification submissions found.":"पहचान सत्यापन के कोई दस्तावेज़ नहीं मिले।","Member safety reports":"सदस्य सुरक्षा रिपोर्ट","No safety reports have been submitted.":"कोई सुरक्षा रिपोर्ट जमा नहीं की गई।","Priority":"प्राथमिकता","Investigating":"जाँच जारी","Dismissed":"खारिज किया गया","Internal Owner note":"आंतरिक ओनर नोट","Save Owner note":"ओनर नोट सेव करें","Countries &amp; Currencies":"देश और मुद्राएँ","Choose supported countries and the default country for new visitors.":"समर्थित देश और नए आगंतुकों के लिए डिफ़ॉल्ट देश चुनें।","Enable at least one country. Currency codes are assigned from this supported list.":"कम से कम एक देश चालू रखें। मुद्रा कोड इस समर्थित सूची से लिए जाते हैं।","Default country for new visitors":"नए आगंतुकों के लिए डिफ़ॉल्ट देश","Default currency:":"डिफ़ॉल्ट मुद्रा:",". Currency conversion and localized payment processing are not connected yet.":"। मुद्रा रूपांतरण और स्थानीय भुगतान प्रक्रिया अभी कनेक्ट नहीं हैं।","Connect. Explore. Enjoy.":"जुड़ें। खोजें। आनंद लें।","Adults 18+ only":"केवल 18+ वयस्क","Countries & Currencies":"देश और मुद्राएँ","Booking":"बुकिंग","TimeMate commission":"TimeMate कमीशन","Only verified wallet balances can be requested. Owner must complete the external transfer through an approved payout provider and record the transaction reference. Automated RazorpayX payouts require separate activation and credentials.":"केवल सत्यापित वॉलेट बैलेंस की निकासी माँगी जा सकती है। ओनर को स्वीकृत भुगतान प्रदाता से बाहरी ट्रांसफर पूरा करके ट्रांज़ैक्शन रेफ़रेंस दर्ज करना होगा। ऑटोमैटिक RazorpayX निकासी के लिए अलग सक्रियण और क्रेडेंशियल आवश्यक हैं।","TimeMate":"TimeMate","TimeMate.":"TimeMate.","pending":"लंबित","confirmed":"पुष्ट","rejected":"अस्वीकृत","cancelled":"रद्द","completed":"पूर्ण","approved":"स्वीकृत","suspended":"निलंबित","active":"सक्रिय","disabled":"बंद","inactive":"निष्क्रिय","verified":"सत्यापित","unverified":"असत्यापित","Customer / Member":"ग्राहक / सदस्य","No public about information added.":"कोई सार्वजनिक परिचय नहीं जोड़ा गया।","No interests added.":"कोई रुचि नहीं जोड़ी गई।","Not specified.":"निर्दिष्ट नहीं।","Connected member":"जुड़ा हुआ सदस्य","Member":"सदस्य","Loading":"लोड हो रहा है…","Retry":"फिर प्रयास करें","View ID":"आईडी देखें","Archive":"आर्काइव करें","Copy":"कॉपी करें","Unblock":"अनब्लॉक करें","Search members":"सदस्य खोजें","Search chats":"चैट खोजें","Search by name or city":"नाम या शहर से खोजें","No results found":"कोई परिणाम नहीं मिला","Email":"ईमेल","Phone":"फ़ोन","Account created. Your Login ID is ready.":"अकाउंट बन गया। आपकी लॉगिन आईडी तैयार है।","Account created. Verify your email, then sign in with your Login ID and password.":"अकाउंट बन गया। ईमेल सत्यापित करें, फिर लॉगिन आईडी और पासवर्ड से साइन इन करें।","Mobile account created. You can sign in using your mobile number and password.":"मोबाइल अकाउंट बन गया। आप मोबाइल नंबर और पासवर्ड से साइन इन कर सकते हैं।","Mobile account submitted. If phone confirmation is enabled in Supabase, verify the number once before password login.":"मोबाइल अकाउंट अनुरोध भेज दिया गया। यदि Supabase में फ़ोन पुष्टि चालू है, तो पासवर्ड से लॉगिन करने से पहले नंबर सत्यापित करें।","Email account created. Your TimeMate account is ready.":"ईमेल अकाउंट बन गया। आपका TimeMate अकाउंट तैयार है।","Signup submitted. Check your email and confirm the verification link before signing in.":"साइनअप अनुरोध भेज दिया गया। साइन इन करने से पहले ईमेल में सत्यापन लिंक खोलें।","OTP sent. Enter the 6-digit code to continue.":"OTP भेज दिया गया। आगे बढ़ने के लिए 6 अंकों का कोड दर्ज करें।","Please check your details and try again.":"कृपया अपनी जानकारी जाँचें और फिर प्रयास करें।","Profile updated successfully.":"प्रोफ़ाइल सफलतापूर्वक अपडेट हुई।","e.g. prasad.official":"उदाहरण: prasad.official","Enter your full name":"अपना पूरा नाम दर्ज करें","Enter your Login ID":"अपनी लॉगिन आईडी दर्ज करें","you@example.com":"you@example.com","+91 98765 43210":"+91 98765 43210","+1 555 123 4567":"+1 555 123 4567","Minimum 8 characters":"कम से कम 8 अक्षर","Enter the new password again":"नया पासवर्ड दोबारा दर्ज करें","Choose account method":"अकाउंट का तरीका चुनें","Open your account profile":"अपनी अकाउंट प्रोफ़ाइल खोलें","Enable push notifications on this device":"इस डिवाइस पर पुश नोटिफ़िकेशन चालू करें","Personal settings":"व्यक्तिगत सेटिंग्स","Open side navigation":"साइड नेविगेशन खोलें","Close navigation panel":"नेविगेशन पैनल बंद करें","All TimeMate features":"TimeMate की सभी सुविधाएँ","Close panel":"पैनल बंद करें","Home Feed is temporarily unavailable":"होम फ़ीड अस्थायी रूप से उपलब्ध नहीं है","What would you like to share with the TimeMate community?":"आप TimeMate समुदाय के साथ क्या साझा करना चाहेंगे?","Song title (optional)":"गीत का नाम (वैकल्पिक)","Song link (YouTube / Instagram / Facebook / direct HTTPS link)":"गीत लिंक (YouTube / Instagram / Facebook / HTTPS लिंक)","Your feed is waiting":"आपकी फ़ीड तैयार है","Edit your post":"अपनी पोस्ट संपादित करें","Search by name, city or interest...":"नाम, शहर या रुचि से खोजें…","No companions found":"कोई कम्पैनियन नहीं मिला","Add to favorites":"पसंदीदा में जोड़ें","User profile details":"यूज़र प्रोफ़ाइल विवरण","Close profile details":"प्रोफ़ाइल विवरण बंद करें","Enter agreed meeting place":"तय किया गया मिलने का स्थान दर्ज करें","Tell the companion about your plan...":"कम्पैनियन को अपनी योजना के बारे में बताएँ…","Enter amount":"राशि दर्ज करें","name@upi":"name@upi","Member profile preview":"सदस्य प्रोफ़ाइल प्रीव्यू","Close profile":"प्रोफ़ाइल बंद करें","Search people by name or city...":"नाम या शहर से लोगों को खोजें…","Clear search":"खोज साफ़ करें","Close":"बंद करें","Start your conversation":"अपनी बातचीत शुरू करें","Attach image, video, audio or document":"इमेज, वीडियो, ऑडियो या दस्तावेज़ जोड़ें","Write a message...":"संदेश लिखें…","Applications are paused":"आवेदन अस्थायी रूप से रुके हैं","Introduce yourself and describe the activities you enjoy...":"अपना परिचय दें और अपनी पसंदीदा गतिविधियाँ बताएँ…","Enter your city":"अपना शहर दर्ज करें","Enter your hourly rate":"अपनी प्रति घंटे की दर दर्ज करें","No application submitted":"कोई आवेदन जमा नहीं किया गया","View profile photo":"प्रोफ़ाइल फ़ोटो देखें","Profile photo":"प्रोफ़ाइल फ़ोटो","Close photo":"फ़ोटो बंद करें","Edit profile photo":"प्रोफ़ाइल फ़ोटो संपादित करें","Drag photo up, down, left or right":"फ़ोटो को ऊपर, नीचे, बाएँ या दाएँ खींचें","Photo position controls":"फ़ोटो की स्थिति के नियंत्रण","Move photo up":"फ़ोटो ऊपर ले जाएँ","Move photo left":"फ़ोटो बाएँ ले जाएँ","Move photo right":"फ़ोटो दाएँ ले जाएँ","Move photo down":"फ़ोटो नीचे ले जाएँ","State / Province / Region":"राज्य / प्रांत / क्षेत्र","Enter song name":"गीत का नाम दर्ज करें","YouTube, Instagram, Facebook or direct HTTPS song link":"YouTube, Instagram, Facebook या सीधा HTTPS गीत लिंक","How can we help?":"हम आपकी कैसे मदद कर सकते हैं?","Describe your issue or question…":"अपनी समस्या या प्रश्न बताएँ…","Include relevant details, dates or booking context. Avoid sharing passwords or payment credentials.":"ज़रूरी जानकारी, तारीख़ या बुकिंग का संदर्भ दें। पासवर्ड या भुगतान क्रेडेंशियल साझा न करें।","Choose accent colour":"एक्सेंट रंग चुनें","Owner access required":"ओनर एक्सेस आवश्यक","support@example.com":"support@example.com","Primary accent colour":"मुख्य एक्सेंट रंग","Example: Museum Visits":"उदाहरण: संग्रहालय भ्रमण","Write a helpful response…":"उपयोगी जवाब लिखें…","Add review note…":"समीक्षा नोट जोड़ें…","UTR / transaction reference":"UTR / ट्रांज़ैक्शन रेफ़रेंस","Record investigation notes or the action taken…":"जाँच नोट या की गई कार्रवाई दर्ज करें…","Main navigation":"मुख्य नेविगेशन","Please log in before enabling notifications.":"नोटिफ़िकेशन चालू करने से पहले कृपया लॉगिन करें।","TimeMate notifications are blocked in your browser. Open the site settings from the address bar, change Notifications to Allow, reload TimeMate, then tap Enable push again.":"आपके ब्राउज़र में TimeMate नोटिफ़िकेशन ब्लॉक हैं। एड्रेस बार से साइट सेटिंग्स खोलें, Notifications को Allow करें, TimeMate रीलोड करें और फिर Enable push दबाएँ।","Push notifications require a secure HTTPS connection. Open the official HTTPS TimeMate website and try again.":"पुश नोटिफ़िकेशन के लिए सुरक्षित HTTPS कनेक्शन आवश्यक है। TimeMate की आधिकारिक HTTPS वेबसाइट खोलकर फिर प्रयास करें।","New registrations are temporarily disabled by TimeMate.":"TimeMate पर नए रजिस्ट्रेशन अस्थायी रूप से बंद हैं।","Create a unique Login ID using 3–30 letters, numbers, dots or hyphens.":"3–30 अक्षरों, अंकों, डॉट या हाइफ़न से अलग लॉगिन आईडी बनाएँ।","Login ID must be 3–30 characters: letters, numbers, dot or hyphen.":"लॉगिन आईडी 3–30 अक्षरों की होनी चाहिए; अक्षर, अंक, डॉट या हाइफ़न इस्तेमाल करें।","Password must contain at least 8 characters.":"पासवर्ड में कम से कम 8 अक्षर होने चाहिए।","Enter a valid email address for account recovery.":"अकाउंट रिकवरी के लिए मान्य ईमेल पता दर्ज करें।","Enter mobile number with country code, or leave it blank.":"देश कोड सहित मोबाइल नंबर दर्ज करें या खाली छोड़ें।","Please enter a valid email address.":"कृपया मान्य ईमेल पता दर्ज करें।","Complete your name, date of birth (18+), city and gender.":"अपना नाम, जन्म तिथि (18+), शहर और लिंग की जानकारी पूरी करें।","New password must contain at least 8 characters.":"नए पासवर्ड में कम से कम 8 अक्षर होने चाहिए।","The new passwords do not match.":"नए पासवर्ड मेल नहीं खाते।","Enter your mobile number with country code, for example +919876543210.":"देश कोड सहित मोबाइल नंबर दर्ज करें, उदाहरण: +919876543210।","Please enter your full name.":"कृपया अपना पूरा नाम दर्ज करें।","TimeMate is available only for adults aged 18+.":"TimeMate केवल 18 वर्ष या उससे अधिक आयु के वयस्कों के लिए है।","Only the authorized Owner can change platform settings.":"केवल अधिकृत ओनर प्लेटफ़ॉर्म सेटिंग्स बदल सकते हैं।","Only the authorized Owner can manage activities.":"केवल अधिकृत ओनर गतिविधियाँ प्रबंधित कर सकते हैं।","Keep at least one activity category active.":"कम से कम एक गतिविधि श्रेणी चालू रखें।","Song title or link is too long.":"गीत का नाम या लिंक बहुत लंबा है।","Please upload a JPG, PNG or WEBP image.":"कृपया JPG, PNG या WEBP इमेज अपलोड करें।","Companion photo must be smaller than 5 MB.":"कम्पैनियन फ़ोटो 5 MB से छोटी होनी चाहिए।","Please sign in first.":"कृपया पहले साइन इन करें।","Please write a short introduction.":"कृपया अपना छोटा परिचय लिखें।","Please enter your city.":"कृपया अपना शहर दर्ज करें।","Please enter a valid hourly rate.":"कृपया प्रति घंटे की सही दर दर्ज करें।","Please select at least one activity.":"कम से कम एक गतिविधि चुनें।","Submit your companion application before verification.":"सत्यापन से पहले अपना कम्पैनियन आवेदन जमा करें।","Please select your identity document or verification photo.":"कृपया अपना पहचान दस्तावेज़ या सत्यापन फ़ोटो चुनें।","Upload a JPG, PNG, WEBP or PDF file.":"JPG, PNG, WEBP या PDF फ़ाइल अपलोड करें।","Verification file must be smaller than 10 MB.":"सत्यापन फ़ाइल 10 MB से छोटी होनी चाहिए।","Please sign in to make a booking.":"बुकिंग करने के लिए कृपया साइन इन करें।","International bookings and payments are not activated yet. Your global profile is saved, but booking will open after payment-provider approval for the relevant countries.":"अंतरराष्ट्रीय बुकिंग और भुगतान अभी सक्रिय नहीं हैं। आपकी वैश्विक प्रोफ़ाइल सेव है, लेकिन संबंधित देशों के लिए भुगतान प्रदाता की स्वीकृति के बाद बुकिंग शुरू होगी।","Please select valid booking dates and times.":"कृपया बुकिंग की सही तारीख़ और समय चुनें।","Please choose a future time range.":"कृपया भविष्य का समय चुनें।","Please enter a meeting location.":"कृपया मिलने का स्थान दर्ज करें।","Unable to calculate booking amount.":"बुकिंग की राशि की गणना नहीं हो सकी।","Invalid booking status.":"बुकिंग की स्थिति मान्य नहीं है।","Booking not found. Refresh your bookings and try again.":"बुकिंग नहीं मिली। अपनी बुकिंग रिफ़्रेश करके फिर प्रयास करें।","You cannot perform this action for this booking or its current status.":"आप इस बुकिंग या इसकी वर्तमान स्थिति पर यह कार्रवाई नहीं कर सकते।","This booking is not ready for completion confirmation.":"यह बुकिंग पूर्णता की पुष्टि के लिए तैयार नहीं है।","The customer must complete the confirmed-booking payment before you can submit completion.":"पूर्णता भेजने से पहले ग्राहक को पुष्ट बुकिंग का भुगतान करना होगा।","This booking is not waiting for your completion confirmation.":"यह बुकिंग आपकी पूर्णता पुष्टि का इंतज़ार नहीं कर रही।","Complete the booking payment before confirming service completion.":"सेवा पूरी होने की पुष्टि से पहले बुकिंग का भुगतान पूरा करें।","Please sign in to save favorites.":"पसंदीदा सेव करने के लिए कृपया साइन इन करें।","Search with at least 2 characters.":"कम से कम 2 अक्षरों से खोजें।","Connect with a member before forwarding a message.":"मैसेज फ़ॉरवर्ड करने से पहले सदस्य से कनेक्ट करें।","Please enter a valid member number.":"कृपया मान्य सदस्य नंबर दर्ज करें।","Message is too long. Maximum 3000 characters.":"मैसेज बहुत लंबा है। अधिकतम 3000 अक्षर।","Chat attachments must be 25 MB or smaller.":"चैट अटैचमेंट 25 MB या उससे छोटा होना चाहिए।","Message cannot be empty.":"मैसेज खाली नहीं हो सकता।","Post text cannot be empty.":"पोस्ट का टेक्स्ट खाली नहीं हो सकता।","Please select a JPG, PNG or WEBP image.":"कृपया JPG, PNG या WEBP इमेज चुनें।","Image size must be less than 5 MB.":"इमेज 5 MB से छोटी होनी चाहिए।","Admin access denied.":"एडमिन एक्सेस अस्वीकार किया गया।","Only an authorized admin can review applications.":"केवल अधिकृत एडमिन आवेदन की समीक्षा कर सकता है।","Invalid application status.":"आवेदन की स्थिति मान्य नहीं है।","Approve the latest identity verification before approving this companion. You can change this rule in Platform Settings.":"इस कम्पैनियन को स्वीकृत करने से पहले नवीनतम पहचान सत्यापन स्वीकृत करें। यह नियम Platform Settings में बदला जा सकता है।","Only an authorized Owner can review verification documents.":"केवल अधिकृत ओनर सत्यापन दस्तावेज़ देख सकते हैं।","Please enter a subject (at least 3 characters) and message (at least 10 characters).":"कृपया विषय (कम से कम 3 अक्षर) और संदेश (कम से कम 10 अक्षर) दर्ज करें।","Please select the companion you want to report.":"जिस कम्पैनियन की रिपोर्ट करनी है, उसे चुनें।","Please describe the safety concern in at least 10 characters.":"सुरक्षा संबंधी समस्या कम से कम 10 अक्षरों में बताएँ।","The selected report target is not valid.":"चुना गया रिपोर्ट लक्ष्य मान्य नहीं है।","An active companion profile is required to request a payout.":"निकासी अनुरोध के लिए सक्रिय कम्पैनियन प्रोफ़ाइल आवश्यक है।","Enter a valid payout amount greater than zero.":"शून्य से अधिक सही निकासी राशि दर्ज करें।","Enter a valid UPI ID, for example name@upi. Bank payouts will be enabled after RazorpayX setup.":"मान्य UPI आईडी दर्ज करें, उदाहरण: name@upi। बैंक निकासी RazorpayX सेटअप के बाद चालू होगी।","Only an authorized Owner can manage payouts.":"केवल अधिकृत ओनर निकासी प्रबंधित कर सकते हैं।","Enter the external payment reference before marking this request as paid.":"इस अनुरोध को भुगतान किया हुआ चिह्नित करने से पहले बाहरी भुगतान रेफ़रेंस दर्ज करें।","Unsupported payout action.":"निकासी की यह कार्रवाई समर्थित नहीं है।","Only an authorized Owner can manage safety reports.":"केवल अधिकृत ओनर सुरक्षा रिपोर्ट प्रबंधित कर सकते हैं।","Only an authorized Owner can manage support tickets.":"केवल अधिकृत ओनर सहायता टिकट प्रबंधित कर सकते हैं।","Only an authorized Owner can change account status.":"केवल अधिकृत ओनर अकाउंट की स्थिति बदल सकते हैं।","You cannot change the status of the Owner account currently in use.":"आप वर्तमान में इस्तेमाल हो रहे ओनर अकाउंट की स्थिति नहीं बदल सकते।","Only an authorized Owner can delete records.":"केवल अधिकृत ओनर रिकॉर्ड हटा सकते हैं।","You cannot delete the account you are currently using as Owner.":"आप उस अकाउंट को नहीं हटा सकते जिसे आप अभी ओनर के रूप में इस्तेमाल कर रहे हैं।","Commission must be between 0% and 50%.":"कमीशन 0% से 50% के बीच होना चाहिए।","At least one country must remain enabled.":"कम से कम एक देश चालू रहना चाहिए।","Push notifications are enabled on this device.":"इस डिवाइस पर पुश नोटिफ़िकेशन चालू हैं।","Choose a new password for your TimeMate account.":"अपने TimeMate अकाउंट के लिए नया पासवर्ड चुनें।","Welcome back to TimeMate.":"TimeMate में आपका स्वागत है।","If an account exists for this email, a password reset link has been sent. Please check your inbox and spam folder.":"यदि इस ईमेल से अकाउंट मौजूद है, तो पासवर्ड रीसेट लिंक भेज दिया गया है। इनबॉक्स और स्पैम फ़ोल्डर देखें।","Your password has been changed. Please sign in with your email address.":"आपका पासवर्ड बदल गया है। कृपया अपने ईमेल से साइन इन करें।","Mobile number verified. Welcome to TimeMate.":"मोबाइल नंबर सत्यापित हो गया। TimeMate में आपका स्वागत है।","You have signed out.":"आप साइन आउट हो गए हैं।","This email address is already verified.":"यह ईमेल पता पहले से सत्यापित है।","A verification link has been sent to your email. Open that email and confirm the link. You can continue using mobile OTP meanwhile.":"आपके ईमेल पर सत्यापन लिंक भेज दिया गया है। ईमेल खोलकर लिंक की पुष्टि करें। तब तक आप मोबाइल OTP इस्तेमाल कर सकते हैं।","Platform settings saved successfully.":"प्लेटफ़ॉर्म सेटिंग्स सफलतापूर्वक सेव हुईं।","Activity categories saved. They are now available in companion applications.":"गतिविधि श्रेणियाँ सेव हो गईं। अब वे कम्पैनियन आवेदन में उपलब्ध हैं।","Please use a secure HTTPS song link.":"कृपया सुरक्षित HTTPS गीत लिंक इस्तेमाल करें।","Profile song saved successfully.":"प्रोफ़ाइल गीत सफलतापूर्वक सेव हुआ।","Your companion application has been deleted.":"आपका कम्पैनियन आवेदन हटा दिया गया है।","Companion photo uploaded. Submit your application to save it.":"कम्पैनियन फ़ोटो अपलोड हो गई। इसे सेव करने के लिए आवेदन जमा करें।","Verification document submitted securely. The Owner will review it.":"सत्यापन दस्तावेज़ सुरक्षित रूप से जमा हो गया। ओनर इसकी समीक्षा करेंगे।","Booking request sent successfully.":"बुकिंग अनुरोध सफलतापूर्वक भेजा गया।","Payment verified successfully. Your receipt and booking payment record are now available.":"भुगतान सफलतापूर्वक सत्यापित हुआ। आपकी रसीद और बुकिंग भुगतान रिकॉर्ड उपलब्ध हैं।","Booking status updated.":"बुकिंग की स्थिति अपडेट हुई।","Completion submitted. Waiting for customer confirmation.":"पूर्णता अनुरोध भेज दिया गया। ग्राहक की पुष्टि का इंतज़ार है।","Booking completed successfully. Thank you for confirming.":"बुकिंग सफलतापूर्वक पूरी हुई। पुष्टि करने के लिए धन्यवाद।","All notifications marked as read.":"सभी नोटिफ़िकेशन पढ़े हुए चिह्नित किए गए।","Removed from favorites.":"पसंदीदा सूची से हटाया गया।","Added to favorites.":"पसंदीदा सूची में जोड़ा गया।","Connection request sent successfully.":"कनेक्शन अनुरोध सफलतापूर्वक भेजा गया।","Full profile access request sent.":"पूरी प्रोफ़ाइल देखने का अनुरोध भेज दिया गया।","Member blocked.":"सदस्य ब्लॉक कर दिया गया।","Report submitted to the safety team.":"रिपोर्ट सुरक्षा टीम को भेज दी गई।","Your post has been shared.":"आपकी पोस्ट साझा कर दी गई।","Your post has been updated.":"आपकी पोस्ट अपडेट कर दी गई।","Your post has been deleted.":"आपकी पोस्ट हटा दी गई।","Profile photo updated with your selected crop and filter.":"प्रोफ़ाइल फ़ोटो आपके चुने हुए क्रॉप और फ़िल्टर के साथ अपडेट हुई।","Your support ticket has been submitted. You can track its status below.":"आपका सहायता टिकट जमा हो गया। आप नीचे इसकी स्थिति देख सकते हैं।","Safety report submitted. The TimeMate Owner team will review it.":"सुरक्षा रिपोर्ट जमा हो गई। TimeMate ओनर टीम इसकी समीक्षा करेगी।","Payout request submitted against your available wallet balance. The Owner will review it.":"उपलब्ध वॉलेट बैलेंस के आधार पर निकासी अनुरोध जमा हो गया। ओनर इसकी समीक्षा करेंगे।","Safety report updated successfully.":"सुरक्षा रिपोर्ट सफलतापूर्वक अपडेट हुई।","Support ticket updated successfully.":"सहायता टिकट सफलतापूर्वक अपडेट हुआ।","Shared music added to your post draft.":"साझा संगीत आपकी पोस्ट के ड्राफ़्ट में जोड़ दिया गया।","Shared music added to your profile song draft.":"साझा संगीत आपकी प्रोफ़ाइल गीत के ड्राफ़्ट में जोड़ दिया गया।","Commission rate saved for new payment orders.":"नए भुगतान ऑर्डर के लिए कमीशन दर सेव हो गई।","Archived chats":"आर्काइव की गई चैट","Back to chats":"चैट पर वापस जाएँ","Archived":"आर्काइव","Unarchive":"आर्काइव से हटाएँ","No archived chats":"कोई आर्काइव चैट नहीं","Archived conversations will appear here.":"आर्काइव की गई बातचीत यहाँ दिखाई देगी।","conversations":"बातचीत","Unpin":"पिन हटाएँ","Pin":"पिन करें","Mute":"म्यूट करें","Unmute":"अनम्यूट करें","Connection chat":"कनेक्शन चैट","Confirmed booking":"पुष्ट बुकिंग","Booking member":"बुकिंग सदस्य","is typing…":"टाइप कर रहे हैं…","Remove":"हटाएँ","an earlier message":"पहले का संदेश","Searching…":"खोज रहे हैं…","Searching members…":"सदस्य खोज रहे हैं…","found":"मिले","City not added":"शहर नहीं जोड़ा गया","TimeMate member":"TimeMate सदस्य","Send a message to begin.":"शुरू करने के लिए संदेश भेजें।","Private chat with people you have connected with, or through confirmed bookings.":"उन लोगों के साथ निजी चैट जिनसे आप जुड़े हैं या जिनकी बुकिंग की पुष्टि हुई है।","This message was deleted.":"यह संदेश हटा दिया गया।","Replying to:":"जवाब दे रहे हैं:","This file type is not supported in chat.":"यह फ़ाइल प्रकार चैट में समर्थित नहीं है।","Device registered":"डिवाइस पंजीकृत","This device is registered for notifications. Actual delivery activates after the secure sender is configured.":"यह डिवाइस नोटिफ़िकेशन के लिए पंजीकृत है। वास्तविक डिलीवरी सुरक्षित sender सेटअप के बाद सक्रिय होगी।","Test push":"पुश टेस्ट","Please wait…":"कृपया प्रतीक्षा करें…","Test notification request queued. Check this device.":"टेस्ट नोटिफ़िकेशन अनुरोध भेजा गया। इस डिवाइस पर जाँचें।","Enable notifications on this device first.":"पहले इस डिवाइस पर नोटिफ़िकेशन चालू करें।","Please log in before testing push notifications.":"पुश नोटिफ़िकेशन टेस्ट करने से पहले लॉगिन करें।"};

  useEffect(() => {
    const root = document.getElementById('root') || document.body;
    const englishDictionary = Object.fromEntries(Object.entries(languageDictionary).map(([english, hindi]) => [hindi, english]));
    const activeDictionary = uiLanguage === 'hi' ? languageDictionary : englishDictionary;
    const translateText = (node) => {
      if (!node || node.nodeType !== Node.TEXT_NODE) return;
      const original = node.nodeValue;
      const key = original?.trim();
      if (key && original.trim() === key && activeDictionary[key]) {
        node.nodeValue = original.replace(key, activeDictionary[key]);
      }
    };
    const translateElement = (element) => {
      if (!element || element.nodeType !== Node.ELEMENT_NODE) return;
      ['placeholder', 'title', 'aria-label'].forEach((attr) => {
        const value = element.getAttribute(attr);
        if (value && activeDictionary[value]) element.setAttribute(attr, activeDictionary[value]);
      });
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let textNode;
      while ((textNode = walker.nextNode())) translateText(textNode);
    };
    const translateAddedNode = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        translateText(node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        translateElement(node);
      }
    };

    translateElement(root);
    // Translate newly mounted UI only. Text and attribute mutations are
    // intentionally not observed here: React owns those updates, and observing
    // every mutation can cause unnecessary work on slower mobile devices.
    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach(translateAddedNode);
      });
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [uiLanguage]);

  const unreadNotifications = useMemo(
    () => notifications.filter((item) => !item.is_read).length,
    [notifications]
  );

  /* ==========================================
     LOAD NOTIFICATIONS
  ========================================== */

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;

    const { data, error: notificationError } = await supabase
      .from('timemate_notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (notificationError) {
      if (notificationError.code === '42P01') {
        setNotifications([]);
        return;
      }

      throw notificationError;
    }

    setNotifications(data || []);
  }, [user?.id]);

  // Keep booking and other in-app notifications live while the member is online.
  useEffect(() => {
    if (!user?.id) return undefined;

    let active = true;
    const refreshNotifications = () => {
      loadNotifications().catch((error) => {
        if (active) console.warn('TimeMate notification refresh failed:', error);
      });
    };

    // Fetch immediately and keep a polling fallback for projects where
    // Supabase Realtime is not enabled for the notifications table.
    refreshNotifications();
    const refreshTimer = window.setInterval(refreshNotifications, 15000);

    const channel = supabase
      .channel(`timemate-notifications-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'timemate_notifications',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          const incoming = payload.new;
          if (payload.eventType === 'INSERT' && incoming?.id) {
            setNotifications((previous) => [
              incoming,
              ...previous.filter((item) => item.id !== incoming.id)
            ].slice(0, 50));
          } else {
            refreshNotifications();
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      window.clearInterval(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [user?.id, loadNotifications]);

  const companionCountryOptions = useMemo(() => {
    const codes = [...new Set(companions.map((item) =>
      item.country_code || item.profiles?.country_code || 'IN'
    ))];
    return codes.map((code) => ({
      code,
      name: COUNTRY_BY_CODE[code]?.name || code
    })).sort((a, b) => a.name.localeCompare(b.name));
  }, [companions]);

  const companionActivityOptions = useMemo(() => {
    return [...new Set(companions.flatMap((item) => Array.isArray(item.activities) ? item.activities : []))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [companions]);

  const filteredCompanions = useMemo(() => {
    const search = searchText.trim().toLowerCase();

    return companions.filter((item) => {
      const name = item.profiles?.full_name || item.full_name || '';
      const city = item.city || item.profiles?.city || '';
      const bio = item.bio || '';
      const countryCode = item.country_code || item.profiles?.country_code || 'IN';
      const country = COUNTRY_BY_CODE[countryCode]?.name || countryCode;
      const region = item.region || item.profiles?.region || '';
      const activities = Array.isArray(item.activities) ? item.activities : [];
      const matchesSearch = !search || `${name} ${city} ${region} ${country} ${bio} ${activities.join(' ')}`
        .toLowerCase().includes(search);
      const matchesCountry = selectedCountryFilter === 'all' || countryCode === selectedCountryFilter;
      const matchesActivity = selectedActivityFilter === 'all' || activities.includes(selectedActivityFilter);
      return matchesSearch && matchesCountry && matchesActivity;
    });
  }, [companions, searchText, selectedCountryFilter, selectedActivityFilter]);

  const chatConversationMap = useMemo(() => {
    const map = new Map();
    conversations.forEach((item) => {
      const otherId = item.participant_a === user?.id ? item.participant_b : item.participant_a;
      if (otherId) map.set(otherId, item);
    });
    return map;
  }, [conversations, user?.id]);

  const visibleConnections = useMemo(() => connections
    .filter((item) => Boolean(chatConversationMap.get(item.other_user_id)?.is_archived) === showArchivedChats)
    .sort((a, b) => Number(Boolean(chatConversationMap.get(b.other_user_id)?.is_pinned)) - Number(Boolean(chatConversationMap.get(a.other_user_id)?.is_pinned))),
  [connections, chatConversationMap, showArchivedChats]);

  const chatBookingContacts = useMemo(() => {
    const connectedIds = new Set(connections.map((item) => item.other_user_id).filter(Boolean));
    const unique = new Map();
    bookings.filter((item) => item.status === 'confirmed' && item.other_user_id && !connectedIds.has(item.other_user_id)
      && Boolean(chatConversationMap.get(item.other_user_id)?.is_archived) === showArchivedChats)
      .forEach((item) => { if (!unique.has(item.other_user_id)) unique.set(item.other_user_id, item); });
    return [...unique.values()].sort((a, b) => Number(Boolean(chatConversationMap.get(b.other_user_id)?.is_pinned)) - Number(Boolean(chatConversationMap.get(a.other_user_id)?.is_pinned)));
  }, [connections, bookings, chatConversationMap, showArchivedChats]);

  /* ==========================================
     LOAD USER DATA AFTER LOGIN
  ========================================== */

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setCompanionProfile(null);
      setIsAdmin(false);
      setCompanions([]);
      setBookings([]);
      setNotifications([]);
      setConversations([]);
      setShowArchivedChats(false);
      setMessages([]);
      return;
    }

    loadDashboardData();
  }, [user?.id]);

  /* ==========================================
     LOAD PROFILE
  ========================================== */

  useEffect(() => {
    if (!user?.id) { setIsStaff(false); setMyAdminTasks([]); return; }
    let cancelled = false;
    (async () => {
      const { data, error: staffError } = await supabase.from('timemate_admin_staff').select('user_id,is_active,display_role,department').eq('user_id', user.id).maybeSingle();
      if (cancelled) return;
      if (staffError) { console.warn('Staff access check:', staffError.message); setIsStaff(false); setStaffPermissions([]); return; }
      const active = Boolean(data?.is_active);
      const { data: permissions, error: permissionError } = await supabase.from('timemate_admin_staff_permissions').select('permission_key').eq('user_id', user.id);
      if (cancelled) return;
      if (permissionError) { console.warn('Staff permissions:', permissionError.message); setIsStaff(false); return; }
      const permissionKeys = (permissions || []).map(item => item.permission_key);
      const sectionAccess = [
        ['overview','overview.view'],['analytics','analytics.view'],['activity','activity.view'],['reports','reports.view'],
        ['users','users.view','users.manage'],['companions','companions.view','companions.manage'],
        ['bookings','bookings.view','bookings.manage'],['chats','chats.view','chats.manage'],
        ['finance','finance.view','finance.manage'],['payouts','payouts.view','payouts.manage'],
        ['countries','countries.view','countries.manage'],['activities','activities.view','activities.manage'],
        ['safety','safety.view','safety.manage'],['support','support.view','support.manage'],
        ['settings','settings.view','settings.manage'],['work','work.view','work.manage']
      ];
      const firstAllowed = sectionAccess.find(item => item.slice(1).some(key => permissionKeys.includes(key)));
      if (firstAllowed && !sectionAccess.some(item => item[0] === staffSection && item.slice(1).some(key => permissionKeys.includes(key)))) setStaffSection(firstAllowed[0]);
      const canViewWork = permissionKeys.includes('work.view') || permissionKeys.includes('work.manage');
      setStaffPermissions(active ? permissionKeys : []);
      setIsStaff(active && permissionKeys.length > 0);
      setStaffCanManageWork(active && permissionKeys.includes('work.manage'));
      if (active && canViewWork) {
        const { data: tasks, error: taskError } = await supabase.from('timemate_admin_tasks').select('*').order('due_at', { ascending: true });
        if (!cancelled && !taskError) setMyAdminTasks(tasks || []);
        if (taskError) console.warn('Staff tasks could not be loaded:', taskError.message);
      } else setMyAdminTasks([]);
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  useEffect(() => {
    if (activeTab === 'my-work' && isStaff && staffSection) loadStaffSection(staffSection);
    if (activeTab === 'admin' && isAdmin && ownerSection === 'staff') loadAdminStaff().catch(err => setError(getErrorMessage(err)));
    if (activeTab === 'admin' && isAdmin && ownerSection === 'work') loadAdminTasks().catch(err => setError(getErrorMessage(err)));
    if (activeTab === 'my-work' && isStaff && (staffPermissions.includes('work.view') || staffPermissions.includes('work.manage'))) loadMyAdminTasks().catch(err => setError(getErrorMessage(err)));
  }, [activeTab, isAdmin, isStaff, ownerSection, adminUsers.length, staffSection, staffPermissions.join('|')]);

  const loadProfile = useCallback(async () => {
    if (!user?.id) return null;

    const { data, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    let profileData = data || null;
    const signupGender = user?.user_metadata?.gender;
    const signupCountry = COUNTRY_BY_CODE[user?.user_metadata?.country_code]
      ? user.user_metadata.country_code
      : 'IN';
    // Never replace a user's saved country with signup metadata on profile refresh.
    // Only repair invalid legacy values, and derive currency/timezone from the saved country.
    if (profileData) {
      const savedCountry = COUNTRY_BY_CODE[profileData.country_code]
        ? profileData.country_code
        : signupCountry;
      const country = COUNTRY_BY_CODE[savedCountry];
      const repairedTimezone = isValidCountryTimezone(savedCountry, profileData.timezone)
        ? profileData.timezone
        : defaultCountryTimezone(savedCountry);
      const repairedLanguage = APP_LANGUAGES.some((language) => language.code === profileData.preferred_language)
        ? profileData.preferred_language
        : (APP_LANGUAGES.some((language) => language.code === user?.user_metadata?.preferred_language)
          ? user.user_metadata.preferred_language
          : 'en');
      if (
        profileData.country_code !== savedCountry ||
        profileData.preferred_currency !== country.currency ||
        profileData.timezone !== repairedTimezone ||
        profileData.preferred_language !== repairedLanguage
      ) {
        const { error: countrySyncError } = await supabase.from('profiles').update({
          country_code: savedCountry,
          preferred_currency: country.currency,
          timezone: repairedTimezone,
          preferred_language: repairedLanguage,
          updated_at: new Date().toISOString()
        }).eq('id', user.id);
        if (countrySyncError) throw countrySyncError;
        profileData = {
          ...profileData,
          country_code: savedCountry,
          preferred_currency: country.currency,
          timezone: repairedTimezone,
          preferred_language: repairedLanguage
        };
      }
    }
    if (profileData && !profileData.gender && signupGender) {
      const { error: genderSyncError } = await supabase
        .from('profiles')
        .update({ gender: signupGender, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (!genderSyncError) profileData = { ...profileData, gender: signupGender };
    }

    setProfile(profileData);
    if (APP_LANGUAGES.some((language) => language.code === profileData?.preferred_language)) {
      setUiLanguage(profileData.preferred_language);
      try { localStorage.setItem('timemate-ui-language', profileData.preferred_language); } catch { /* ignore */ }
    }

    if (profileData) {
      setProfileForm({
        fullName: profileData.full_name || '',
        city: profileData.city || '',
        region: profileData.region || '',
        countryCode: profileData.country_code || user?.user_metadata?.country_code || 'IN',
        timezone: isValidCountryTimezone(
          profileData.country_code || user?.user_metadata?.country_code || 'IN',
          profileData.timezone
        )
          ? profileData.timezone
          : defaultCountryTimezone(profileData.country_code || user?.user_metadata?.country_code || 'IN') || '',
        dateOfBirth: profileData.date_of_birth || '',
        gender: profileData.gender || '',
        accountMode: ['customer', 'companion', 'both'].includes(profileData.account_mode) ? profileData.account_mode : 'customer'
      });
    }

    return data;
  }, [user?.id]);

  /* ==========================================
     ADMIN ACCESS CHECK
  ========================================== */

  const checkAdminAccess = useCallback(async () => {
    if (!user?.id) {
      setIsAdmin(false);
      return false;
    }

    const { data, error: adminError } = await supabase.rpc(
      'timemate_is_admin'
    );

    if (adminError) {
      setIsAdmin(false);
      return false;
    }

    const allowed = data === true;

    setIsAdmin(allowed);

    return allowed;
  }, [user?.id]);

  const loadProfilePreviews = useCallback(async (profileIds) => {
    const ids = [...new Set((profileIds || []).filter(Boolean))];
    if (!ids.length) return [];
    const { data, error: previewError } = await supabase.rpc('timemate_get_profile_previews', { p_profile_ids: ids });
    if (previewError) throw previewError;
    return data || [];
  }, [user?.id]);

  /* ==========================================
     LOAD APPROVED COMPANIONS
  ========================================== */

  const loadCompanions = useCallback(async () => {
    const { data, error: companionError } = await supabase
      .from('companion_profiles')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (companionError) throw companionError;

    const rows = data || [];

    const userIds = rows.map((item) => item.user_id);

    let profileRows = [];

    if (userIds.length) {
      profileRows = await loadProfilePreviews(userIds);
    }

    const profileMap = new Map(
      profileRows.map((item) => [item.id, item])
    );

    setCompanions(
      rows.map((item) => ({
        ...item,
        profiles: profileMap.get(item.user_id) || null
      }))
    );
  }, [loadProfilePreviews]);

  /* ==========================================
     LOAD CONNECTION REQUESTS AND CONNECTIONS
  ========================================== */

  const loadConnectionsData = useCallback(async () => {
    if (!user?.id) return;

    const [requestResult, connectionResult, accessResult] = await Promise.all([
      supabase.from('timemate_connection_requests').select('*')
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`).order('created_at', { ascending: false }),
      supabase.from('timemate_connections').select('*')
        .or(`user_a.eq.${user.id},user_b.eq.${user.id}`).order('created_at', { ascending: false }),
      supabase.from('timemate_profile_access_requests').select('*').order('created_at', { ascending: false })
    ]);

    if (requestResult.error) throw requestResult.error;
    if (connectionResult.error) throw connectionResult.error;
    if (accessResult.error) throw accessResult.error;
    setProfileAccessRequests(accessResult.data || []);

    const requestRows = requestResult.data || [];
    const connectionRows = connectionResult.data || [];
    const otherIds = [...new Set([
      ...requestRows.map((item) => item.sender_id === user.id ? item.receiver_id : item.sender_id),
      ...connectionRows.map((item) => item.user_a === user.id ? item.user_b : item.user_a),
      ...(accessResult.data || []).map((item) => item.requester_id === user.id ? item.profile_owner_id : item.requester_id)
    ].filter(Boolean))];

    let profileMap = new Map();
    let companionUserIds = new Set();
    if (otherIds.length) {
      const profileRows = await loadProfilePreviews(otherIds);
      profileMap = new Map(profileRows.map((item) => [item.id, item]));
      const { data: companionRows, error: companionError } = await supabase
        .from('companion_profiles')
        .select('user_id, status')
        .in('user_id', otherIds);
      if (companionError) throw companionError;
      companionUserIds = new Set((companionRows || []).filter((item) => item.status === 'approved').map((item) => item.user_id));
    }
    const profileWithType = (id) => {
      const item = profileMap.get(id);
      return item ? { ...item, account_type: companionUserIds.has(id) ? 'Companion' : 'Customer' } : null;
    };

    setConnectionRequests(requestRows.map((item) => ({
      ...item,
      other_profile: profileWithType(item.sender_id === user.id ? item.receiver_id : item.sender_id)
    })));
    setProfileAccessRequests((accessResult.data || []).map((item) => ({
      ...item,
      other_profile: profileWithType(item.requester_id === user.id ? item.profile_owner_id : item.requester_id)
    })));
    setConnections(connectionRows.map((item) => {
      const otherId = item.user_a === user.id ? item.user_b : item.user_a;
      return { ...item, other_user_id: otherId, other_profile: profileWithType(otherId) };
    }));
  }, [user?.id, loadProfilePreviews]);

  /* ==========================================
     LOAD BOOKINGS
  ========================================== */

  const loadBookings = useCallback(async () => {
    if (!user?.id) return;

    // bookings.companion_id stores companion_profiles.id,
    // not the companion's auth user ID.
    const { data: myApplication, error: applicationError } = await supabase
      .from('companion_profiles')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (applicationError) throw applicationError;

    let query = supabase
      .from('bookings')
      .select('*')
      .eq('customer_id', user.id);

    if (myApplication?.id) {
      query = supabase
        .from('bookings')
        .select('*')
        .or(`customer_id.eq.${user.id},companion_id.eq.${myApplication.id}`);
    }

    const { data, error: bookingError } = await query
      .order('created_at', { ascending: false });

    if (bookingError) throw bookingError;

    const bookingRows = data || [];
    const companionProfileIds = [...new Set(bookingRows.map((item) => item.companion_id).filter(Boolean))];
    let companionUserMap = new Map();
    if (companionProfileIds.length) {
      const { data: companionRows, error: companionRowsError } = await supabase
        .from('companion_profiles')
        .select('id, user_id')
        .in('id', companionProfileIds);
      if (companionRowsError) throw companionRowsError;
      companionUserMap = new Map((companionRows || []).map((item) => [item.id, item.user_id]));
    }

    const otherUserIds = [...new Set(bookingRows.map((item) =>
      item.customer_id === user.id ? companionUserMap.get(item.companion_id) : item.customer_id
    ).filter(Boolean))];
    let bookingProfileMap = new Map();
    if (otherUserIds.length) {
      const bookingProfiles = await loadProfilePreviews(otherUserIds);
      bookingProfileMap = new Map(bookingProfiles.map((item) => [item.id, item]));
    }

    const { data: financialRows, error: financialError } = bookingRows.length
      ? await supabase.from('timemate_booking_financials').select('booking_id,gross_paise,commission_paise,companion_net_paise,currency,payment_status,paid_at').in('booking_id', bookingRows.map((item) => item.id))
      : { data: [], error: null };
    if (financialError) throw financialError;
    const financialMap = new Map((financialRows || []).map((item) => [item.booking_id, item]));
    setBookings(bookingRows.map((item) => {
      const otherUserId = item.customer_id === user.id
        ? companionUserMap.get(item.companion_id)
        : item.customer_id;
      return {
        ...item,
        financial: financialMap.get(item.id) || null,
        other_user_id: otherUserId || null,
        other_profile: bookingProfileMap.get(otherUserId) || null
      };
    }));
  }, [user?.id, loadProfilePreviews]);

  /* ==========================================
     LOAD MY COMPANION APPLICATION
  ========================================== */

  const loadMyVerification = useCallback(async () => {
    if (!user?.id) return null;
    const { data, error: verificationError } = await supabase
      .from('companion_verification_submissions')
      .select('*')
      .eq('user_id', user.id)
      .order('submitted_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (verificationError) throw verificationError;
    setMyVerification(data || null);
    return data;
  }, [user?.id]);

  const loadMyApplication = useCallback(async () => {
    if (!user?.id) return null;

    const { data, error: applicationError } = await supabase
      .from('companion_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (applicationError) throw applicationError;

    setCompanionProfile(data || null);

    if (data) {
      setApplicationForm({
        bio: data.bio || '',
        city: data.city || '',
        hourlyRate: data.hourly_rate || '',
        activities: data.activities || []
      });
      setCompanionPhotoPath(data.profile_photo_path || '');
    } else {
      setCompanionPhotoPath('');
    }

    return data;
  }, [user?.id]);     
    /* ==========================================
     LOAD CONVERSATIONS
  ========================================== */

  const loadConversations = useCallback(async () => {
    if (!user?.id) return;

    const { data, error: conversationError } = await supabase
      .from('conversations')
      .select('*')
      .or(`participant_a.eq.${user.id},participant_b.eq.${user.id}`)
      .order('created_at', { ascending: false });

    if (conversationError) throw conversationError;

    const rows = data || [];
    const conversationIds = rows.map((item) => item.id);
    let preferenceMap = new Map();
    if (conversationIds.length) {
      const { data: preferenceRows, error: preferenceError } = await supabase.from('chat_user_preferences')
        .select('conversation_id,is_pinned,is_archived,is_muted')
        .eq('user_id', user.id).in('conversation_id', conversationIds);
      if (preferenceError) throw preferenceError;
      preferenceMap = new Map((preferenceRows || []).map((item) => [item.conversation_id, item]));
    }
    setConversations(rows.map((item) => ({
      ...item,
      ...(preferenceMap.get(item.id) || { is_pinned: false, is_archived: false, is_muted: false })
    })));
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const channel = supabase.channel('timemate-connection-requests-' + user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'timemate_connection_requests', filter: 'sender_id=eq.' + user.id }, () => {
        loadConnectionsData();
        loadNotifications();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'timemate_connection_requests', filter: 'receiver_id=eq.' + user.id }, () => {
        loadConnectionsData();
        loadNotifications();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id, loadConnectionsData, loadNotifications]);

  /* ==========================================
     LOAD DASHBOARD DATA
  ========================================== */

  const loadDashboardData = useCallback(async () => {
    if (!user?.id) return;

    setDataLoading(true);
    setError('');

    try {
      // Check Owner access independently so a missing optional feature table
      // cannot prevent the Admin Dashboard from appearing.
      await checkAdminAccess();

      const results = await Promise.allSettled([
        loadProfile(),
        loadCompanions(),
        loadBookings(),
        loadNotifications(),
        loadConnectionsData(),
        loadMyApplication(),
        loadMyVerification(),
        loadConversations()
      ]);

      const failedLoads = results
        .map((result, index) => ({ result, index }))
        .filter(({ result }) => result.status === 'rejected');

      if (failedLoads.length) {
        const firstError = failedLoads[0].result.reason;
        setError(getErrorMessage(firstError));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDataLoading(false);
    }
  }, [
    user?.id,
    loadProfile,
    loadCompanions,
    loadBookings,
    loadNotifications,
    loadConnectionsData,
    loadMyApplication,
    loadMyVerification,
    loadConversations,
    checkAdminAccess
  ]);

  /* ==========================================
     LOGIN / SIGNUP
  ========================================== */

  async function handleAuth(event) {
    event.preventDefault(); setError(''); setSuccess('');
    const loginId = String(authForm.loginId || '').trim().toLowerCase();
    const password = authForm.password;
    const loginEmail = String(authForm.email || '').trim().toLowerCase();
    const recoveryEmail = String(authForm.email || '').trim().toLowerCase();
    if (authMode === 'signup' && !platformSettings.allow_new_signups) { setError('New registrations are temporarily disabled by TimeMate.'); return; }
    if (authMode === 'signup') {
      if (!String(authForm.fullName || '').trim()) { setError('Please enter your full name.'); return; }
      if (!authForm.dateOfBirth || ageFromDate(authForm.dateOfBirth) < MINIMUM_AGE) { setError('TimeMate is available only for adults aged 18+. Enter a valid date of birth.'); return; }
      if (!COUNTRY_BY_CODE[authForm.countryCode]) { setError('Please select a valid country.'); return; }
      if (!isValidCountryTimezone(authForm.countryCode, authForm.timezone)) { setError('Please select a valid time zone for your selected country.'); return; }
    }
    if (authMode === 'signup' || (authMode === 'login' && authLoginType === 'username') || (authMode === 'login' && authLoginType === 'email' && emailLoginNeedsUsername)) {
      if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(loginId)) { setError('Username must be 3–30 characters: letters, numbers, dot, underscore or hyphen.'); return; }
    }
    if (authMode === 'login' && authLoginType === 'email' && !isValidEmail(loginEmail)) { setError('Enter your Gmail address.'); return; }
    if (authMode === 'login' || authMode === 'signup') {
      if (password.length < 8 || password.length > 128) { setError('Password must contain 8–128 characters.'); return; }
      if (authMode === 'signup' && recoveryEmail && !isValidEmail(recoveryEmail)) { setError('Enter a valid Gmail/email address, or leave it blank.'); return; }
    }
    if (authMode === 'forgot') { setError('Secure recovery for Username + verified email is not enabled yet. No reset link has been sent.'); return; }
    if (authMode === 'reset' && (password.length < 8 || password !== confirmPassword)) { setError(password.length < 8 ? 'New password must contain at least 8 characters.' : 'The new passwords do not match.'); return; }
    setLoading(true);
    try {
      if (authMode === 'signup' || authMode === 'login') {
        const payload = authMode === 'signup'
          ? { action: 'signup', loginId, password, recoveryEmail: recoveryEmail || null, profile: { full_name: authForm.fullName.trim(), date_of_birth: authForm.dateOfBirth, gender: authForm.gender || null, country_code: authForm.countryCode, timezone: authForm.timezone, city: authForm.city.trim(), region: authForm.region.trim() || null, account_mode: authForm.accountMode, preferred_currency: countryCurrency(authForm.countryCode) } }
          : authLoginType === 'email'
            ? { action: 'login_email', email: loginEmail, loginId: emailLoginNeedsUsername ? loginId : undefined, password }
            : { action: 'login', loginId, password };
        const { data, error: authError } = await supabase.functions.invoke('timemate-login-id-auth', { body: payload });
        if (authError) {
          let serverMessage = '';
          try {
            const response = authError.context;
            if (response && typeof response.clone === 'function') {
              const errorBody = await response.clone().json();
              serverMessage = errorBody?.error || errorBody?.message || '';
            }
          } catch { /* Keep the original network error when no JSON body is available. */ }
          throw new Error(serverMessage || authError.message || 'Sign-in failed. Please try again.');
        }
        if (data?.requiresUsername) { setEmailLoginNeedsUsername(true); setError(data.error); return; }
        if (data?.error) throw new Error(data.error);
        if (!data?.session) { setSuccess(data?.message || 'Account created. Sign in with your Username and password.'); if (authMode === 'signup') setAuthMode('login'); return; }
        const { error: sessionError } = await supabase.auth.setSession(data.session); if (sessionError) throw sessionError;
        if (authMode === 'signup' && data.session.user?.id) {
          const { error: profileSaveError } = await supabase.from('profiles').update({ full_name: authForm.fullName.trim(), date_of_birth: authForm.dateOfBirth, gender: authForm.gender || null, country_code: authForm.countryCode, timezone: authForm.timezone, city: authForm.city.trim(), region: authForm.region.trim() || null, account_mode: authForm.accountMode, preferred_currency: countryCurrency(authForm.countryCode), updated_at: new Date().toISOString() }).eq('id', data.session.user.id);
          if (profileSaveError) throw profileSaveError;
        }
        setSuccess(authMode === 'signup' ? 'Your TimeMate account is ready.' : 'Welcome back to TimeMate.');
      } else if (authMode === 'reset') {
        const { error: updateError } = await supabase.auth.updateUser({ password }); if (updateError) throw updateError;
        await unregisterCurrentPushToken(); await supabase.auth.signOut(); setAuthForm((v) => ({ ...v, password: '' })); setConfirmPassword(''); setAuthMode('login');
        setSuccess('Your password has been changed. Please sign in with your Username.');
      }
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }
  /* ==========================================
     LOGOUT
  ========================================== */

  async function unregisterCurrentPushToken() {
    let token = null;
    try { token = localStorage.getItem('timemate-fcm-token'); } catch { /* storage may be unavailable */ }
    if (user?.id && token) {
      const { error } = await supabase.from('timemate_push_tokens').delete()
        .eq('user_id', user.id).eq('token', token);
      if (error) console.warn('Could not remove this device push token:', error.message);
    }
    try { localStorage.removeItem('timemate-fcm-token'); } catch { /* storage may be unavailable */ }
    setPushEnabled(false);
  }

  async function logout() {
    setError('');
    await unregisterCurrentPushToken();

    const { error: logoutError } =
      await supabase.auth.signOut();

    if (logoutError) {
      setError(getErrorMessage(logoutError));
      return;
    }

    setSession(null);
    setUser(null);
    setActiveTab('explore');
    setSuccess('You have signed out.');
  }

  /* ==========================================
     ADD OR VERIFY OPTIONAL EMAIL
  ========================================== */

  async function saveAccountEmail(event) {
    event.preventDefault();
    if (!user?.id) return;

    setError('');
    setSuccess('');

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('optionalEmail') || '').trim().toLowerCase();

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (email === String(user.email || '').toLowerCase() && user.email_confirmed_at) {
      setSuccess('This email address is already verified.');
      return;
    }

    setLoading(true);
    try {
      const { error: emailError } = await supabase.auth.updateUser({ email });
      if (emailError) throw emailError;
      setSuccess('A verification link has been sent to your email. Open that email and confirm the link. You can continue using mobile OTP meanwhile.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  /* ==========================================
     SAVE USER PROFILE
  ========================================== */

  async function saveProfile(event) {
    event.preventDefault();

    if (!user?.id) return;

    setError('');
    setSuccess('');

    if (!profileForm.fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (
      profileForm.dateOfBirth &&
      ageFromDate(profileForm.dateOfBirth) < MINIMUM_AGE
    ) {
      setError('TimeMate is available only for adults aged 18+.');
      return;
    }
    if (!COUNTRY_BY_CODE[profileForm.countryCode]) {
      setError('Please select a valid country.');
      return;
    }
    if (!isValidCountryTimezone(profileForm.countryCode, profileForm.timezone)) {
      setError('Please select a valid time zone for your selected country.');
      return;
    }

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          full_name: profileForm.fullName.trim(),
          city: profileForm.city.trim(),
          region: profileForm.region.trim() || null,
          country_code: profileForm.countryCode,
          preferred_currency: countryCurrency(profileForm.countryCode),
          timezone: profileForm.timezone || countryTimezone(profileForm.countryCode),
          date_of_birth: profileForm.dateOfBirth || null,
          gender: profileForm.gender || null,
          account_mode: profileForm.accountMode,
          updated_at: new Date().toISOString()
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      await loadProfile();
      if (companionProfile?.user_id === user.id) {
        await loadMyApplication();
        await loadCompanions();
      }

      setSuccess('Profile updated successfully. If your country changed, review your companion hourly rate before enabling availability again.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  useEffect(() => {
    try {
      localStorage.setItem('timemate-personal-theme', personalDisplay.theme);
      localStorage.setItem('timemate-personal-accent', personalDisplay.accent);
      localStorage.setItem('timemate-personal-font-size', personalDisplay.fontSize);
      localStorage.setItem('timemate-personal-density', personalDisplay.density);
    } catch {
      // Personal display preferences remain available for this session.
    }
  }, [personalDisplay]);

  function updatePersonalDisplay(key, value) {
    setPersonalDisplay((current) => ({ ...current, [key]: value }));
  }

  function updatePlatformSetting(key, value) {
    setPlatformSettings((current) => ({ ...current, [key]: value }));
  }

  async function savePlatformSettings(event) {
    event.preventDefault();
    if (!isAdmin || !user?.id) {
      setError('Only the authorized Owner can change platform settings.');
      return;
    }

    setError('');
    setSuccess('');
    setPlatformSettingsSaving(true);

    try {
      const payload = {
        site_name: String(platformSettings.site_name || 'TimeMate').trim().slice(0, 80) || 'TimeMate',
        support_email: String(platformSettings.support_email || '').trim().slice(0, 254),
        allow_new_signups: Boolean(platformSettings.allow_new_signups),
        maintenance_mode: Boolean(platformSettings.maintenance_mode),
        allow_companion_applications: Boolean(platformSettings.allow_companion_applications),
        require_companion_verification: Boolean(platformSettings.require_companion_verification),
        public_feed_enabled: Boolean(platformSettings.public_feed_enabled),
        comments_enabled: Boolean(platformSettings.comments_enabled),
        display_theme: ['dark', 'light', 'system'].includes(platformSettings.display_theme) ? platformSettings.display_theme : 'dark',
        display_accent: /^#[0-9A-Fa-f]{6}$/.test(platformSettings.display_accent || '') ? platformSettings.display_accent : '#18aab4',
        display_font_size: ['small', 'medium', 'large'].includes(platformSettings.display_font_size) ? platformSettings.display_font_size : 'medium',
        display_density: ['compact', 'comfortable'].includes(platformSettings.display_density) ? platformSettings.display_density : 'comfortable',
        display_home: ['explore', 'feed'].includes(platformSettings.display_home) ? platformSettings.display_home : 'explore',
        enabled_countries: [...new Set((Array.isArray(platformSettings.enabled_countries) ? platformSettings.enabled_countries : ['IN']).filter(code => COUNTRY_BY_CODE[code]))],
        default_country: COUNTRY_BY_CODE[platformSettings.default_country] ? platformSettings.default_country : 'IN',
        default_currency: countryCurrency(platformSettings.default_country || 'IN'),
        activity_categories: Array.isArray(platformSettings.activity_categories) && platformSettings.activity_categories.length
          ? [...new Set(platformSettings.activity_categories.map((item) => String(item).trim()).filter(Boolean))].slice(0, 40)
          : ACTIVITIES
      };

      if (payload.support_email && !isValidEmail(payload.support_email)) {
        throw new Error('Please enter a valid support email address.');
      }

      const { error: saveError } = await supabase
        .from('timemate_platform_settings')
        .upsert({
          id: 1,
          settings: payload,
          updated_by: user.id,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });

      if (saveError) throw saveError;
      setPlatformSettings(payload);
      setSuccess('Platform settings saved successfully.');
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setPlatformSettingsSaving(false);
    }
  }

  async function saveActivityCategories(event) {
    event.preventDefault();
    if (!isAdmin || !user?.id) {
      setError('Only the authorized Owner can manage activities.');
      return;
    }
    const categories = [...new Set((platformSettings.activity_categories || ACTIVITIES)
      .map((item) => String(item).trim()).filter(Boolean))].slice(0, 40);
    if (!categories.length) {
      setError('Keep at least one activity category active.');
      return;
    }
    setError('');
    setSuccess('');
    setPlatformSettingsSaving(true);
    try {
      const { data, error: readError } = await supabase
        .from('timemate_platform_settings').select('settings').eq('id', 1).maybeSingle();
      if (readError) throw readError;
      const mergedSettings = { ...(data?.settings || {}), ...platformSettings, activity_categories: categories };
      const { error: saveError } = await supabase.from('timemate_platform_settings').upsert({
        id: 1, settings: mergedSettings, updated_by: user.id, updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
      if (saveError) throw saveError;
      setPlatformSettings((current) => ({ ...current, activity_categories: categories }));
      setSuccess('Activity categories saved. They are now available in companion applications.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPlatformSettingsSaving(false);
    }
  }

  async function saveProfileSong(event) {
    event.preventDefault();

    if (!user?.id) return;

    setError('');
    setSuccess('');

    const title = profileSongTitle.trim();
    const songUrl = profileSongUrl.trim();

    if (songUrl) {
      try {
        const parsedUrl = new URL(songUrl);
        if (parsedUrl.protocol !== 'https:') {
          throw new Error('Please use a secure HTTPS song link.');
        }
      } catch (urlError) {
        setError(urlError.message || 'Please enter a valid song URL.');
        return;
      }
    }

    if (title.length > 120 || songUrl.length > 2048) {
      setError('Song title or link is too long.');
      return;
    }

    setProfileSongLoading(true);

    try {
      let audioPath = profileSongAudioPath || null;
      if (profileSongAudioFile) {
        if (!profileSongAudioFile.type.startsWith('audio/')) throw new Error('Choose a valid audio file.');
        if (profileSongAudioFile.size > 15 * 1024 * 1024) throw new Error('Song audio must be 15 MB or smaller.');
        const extension = profileSongAudioFile.name.split('.').pop()?.toLowerCase() || 'mp3';
        audioPath = `${user.id}/songs/profile-${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
        const { error: uploadError } = await supabase.storage.from('timemate-social-media').upload(audioPath, profileSongAudioFile, { cacheControl: '3600', upsert: false, contentType: profileSongAudioFile.type });
        if (uploadError) throw uploadError;
      }

      const { error: saveError } = await supabase
        .from('timemate_social_profiles')
        .upsert({
          user_id: user.id,
          display_name: displayName,
          profile_song_title: title || null,
          profile_song_url: songUrl || null,
          profile_song_audio_path: audioPath,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id' });

      if (saveError) throw saveError;
      setProfileSongAudioPath(audioPath || '');
      setProfileSongAudioFile(null);

      setSuccess('Profile song saved successfully.');
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setProfileSongLoading(false);
    }
  }

  /* ==========================================
     CREATE OR UPDATE COMPANION PROFILE
  ========================================== */

  async function deleteMyApplication() {
    if (!user?.id || !companionProfile?.id) return;
    if (!window.confirm('Delete your companion application? This cannot be undone.')) return;
    setError(''); setSuccess('');
    try {
      const { count, error: checkError } = await supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('companion_id', companionProfile.id);
      if (checkError) throw checkError;
      if (count > 0) throw new Error('This application has booking history and cannot be deleted. Contact support.');
      const { data, error: deleteError } = await supabase.from('companion_profiles').delete().eq('user_id', user.id).select('id');
      if (deleteError) throw deleteError;
      if (!data?.length) throw new Error('Application was not deleted. Check database permissions.');
      setCompanionProfile(null); setCompanionPhotoPath(''); setApplicationForm({ bio: '', city: profile?.city || '', hourlyRate: '', activities: [] });
      await loadCompanions(); setSuccess('Your companion application has been deleted.'); setActiveTab('apply');
    } catch (err) { setError(getErrorMessage(err)); }
  }

  async function uploadCompanionPhoto(event) {
    const file = event.target.files?.[0];
    if (!file || !user?.id) return;

    setError('');
    setSuccess('');

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setError('Please upload a JPG, PNG or WEBP image.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Companion photo must be smaller than 5 MB.');
      event.target.value = '';
      return;
    }

    try {
      const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
      const filePath = `${user.id}/${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type
        });
      if (uploadError) throw uploadError;

      setCompanionPhotoPath(filePath);
      setSuccess('Companion photo uploaded. Submit your application to save it.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      event.target.value = '';
    }
  }

  async function submitApplication(event) {
    event.preventDefault();

    if (!user?.id) {
      setError('Please sign in first.');
      return;
    }

    setError('');
    setSuccess('');

    const rate = Number(applicationForm.hourlyRate);

    if (!applicationForm.bio.trim()) {
      setError('Please write a short introduction.');
      return;
    }

    if (!applicationForm.city.trim()) {
      setError('Please enter your city.');
      return;
    }

    if (!Number.isFinite(rate) || rate <= 0) {
      setError('Please enter a valid hourly rate.');
      return;
    }

    if (!applicationForm.activities.length) {
      setError('Please select at least one activity.');
      return;
    }

    try {
      const existing = companionProfile;

      const payload = {
        user_id: user.id,
        bio: applicationForm.bio.trim(),
        city: applicationForm.city.trim(),
        country_code: profile?.country_code || profileForm.countryCode || 'IN',
        currency_code: profile?.preferred_currency || countryCurrency(profile?.country_code || 'IN'),
        timezone: profile?.timezone || countryTimezone(profile?.country_code || 'IN'),
        hourly_rate: rate,
        activities: applicationForm.activities,
        profile_photo_path: companionPhotoPath || existing?.profile_photo_path || null,
        status: existing?.status === 'suspended' || existing?.status === 'rejected'
          ? existing.status
          : 'approved',
        is_available: existing?.is_available ?? true
      };

      let query;

      if (existing?.user_id) {
        query = supabase
          .from('companion_profiles')
          .update(payload)
          .eq('user_id', user.id);
      } else {
        query = supabase
          .from('companion_profiles')
          .insert(payload);
      }

      const { error: applicationError } = await query;

      if (applicationError) throw applicationError;

      await loadMyApplication();

      setSuccess(
        existing
          ? 'Your application has been updated.'
          : 'Your companion application has been submitted for review.'
      );

      setActiveTab('application');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function submitCompanionVerification() {
    if (!user?.id || !companionProfile?.id) {
      setError('Submit your companion application before verification.');
      return;
    }
    if (!verificationFile) {
      setError('Please select your identity document or verification photo.');
      return;
    }
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(verificationFile.type)) {
      setError('Upload a JPG, PNG, WEBP or PDF file.');
      return;
    }
    if (verificationFile.size > 10 * 1024 * 1024) {
      setError('Verification file must be smaller than 10 MB.');
      return;
    }
    setError('');
    setSuccess('');
    try {
      const extension = verificationFile.name.split('.').pop()?.toLowerCase() || 'file';
      const filePath = `${user.id}/${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('timemate-companion-verification')
        .upload(filePath, verificationFile, {
          cacheControl: '3600',
          upsert: false,
          contentType: verificationFile.type
        });
      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase
        .from('companion_verification_submissions')
        .insert({
          companion_id: companionProfile.id,
          user_id: user.id,
          file_path: filePath,
          status: 'pending'
        });
      if (insertError) throw insertError;

      // The submission row is the source of truth for pending verification.
      // Regular users are intentionally not allowed to update verification fields
      // on companion_profiles; only the TimeMate admin review flow may do that.

      setVerificationFile(null);
      await loadMyVerification();
      await loadMyApplication();
      setSuccess('Verification document submitted securely. The Owner will review it.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  /* ==========================================
     CREATE BOOKING
  ========================================== */

  async function createBooking(companion) {
    if (!user?.id || !companion?.id || !companion?.user_id) {
      setError('Please sign in to make a booking.');
      return;
    }
    setError('');
    setSuccess('');

    const bookingTimezone = profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    const start = dateTimeLocalToUtc(bookingForm.startTime, bookingTimezone);
    const end = dateTimeLocalToUtc(bookingForm.endTime, bookingTimezone);

    if (
      !bookingForm.startTime ||
      !bookingForm.endTime ||
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime())
    ) {
      setError('Please select valid booking dates and times.');
      return;
    }

    if (start <= new Date() || end <= start) {
      setError('Please choose a future time range.');
      return;
    }

    if (!bookingForm.location.trim()) {
      setError('Please enter a meeting location.');
      return;
    }

    const hourlyRate = Number(companion.hourly_rate);

    const hours =
      (end.getTime() - start.getTime()) / (1000 * 60 * 60);

    const amount = Math.ceil(hours * hourlyRate);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Unable to calculate booking amount.');
      return;
    }

    try {
      // Ask the server to check the live slot before creating the request.
      // The database trigger checks again under a per-companion lock, so
      // simultaneous requests cannot reserve the same time range.
      const { data: slotAvailable, error: availabilityError } = await supabase.rpc(
        'timemate_is_booking_slot_available',
        {
          p_companion_id: companion.id,
          p_start_time: start.toISOString(),
          p_end_time: end.toISOString()
        }
      );

      if (availabilityError) throw availabilityError;
      if (slotAvailable !== true) {
        throw new Error('This companion is unavailable for the selected time. Please choose another slot.');
      }

      const { data: createdBooking, error: bookingError } = await supabase
        .from('bookings')
        .insert({
          customer_id: user.id,
          companion_id: companion.id,
          start_time: start.toISOString(),
          end_time: end.toISOString(),
          meeting_location: bookingForm.location.trim(),
          notes: bookingForm.notes.trim() || null,
          total_amount: amount,
          currency_code: companion.currency_code || companion.profiles?.preferred_currency || companion.profiles?.currency_code || 'INR',
          country_code: companion.country_code || companion.profiles?.country_code || 'IN',
          status: 'pending'
        })
        .select('id')
        .single();

      if (bookingError) throw bookingError;

      // SMS is a best-effort add-on. A provider problem must never undo a booking.
      const { data: smsResult, error: smsError } = await supabase.functions.invoke('timemate-sms', {
        body: { booking_id: createdBooking.id, event: 'booking_created' }
      });
      if (smsError) console.warn('TimeMate booking SMS was not sent:', smsError.message);
      else if (smsResult?.sent === false) console.info('TimeMate booking SMS status:', smsResult.message || smsResult.reason);

      setSelectedCompanion(null);

      setBookingForm({
        startTime: '',
        endTime: '',
        location: '',
        notes: ''
      });

      await loadBookings();

      setSuccess('Booking request sent successfully.');
      setActiveTab('bookings');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function payForBooking(booking) {
    if (!user?.id || !booking || booking.customer_id !== user.id || booking.status !== 'confirmed' || booking.financial) return;
    if ((booking.currency_code || 'INR') !== 'INR') {
      setError('International payment collection is not enabled yet. Your international booking can be confirmed; payment will be activated separately.');
      return;
    }
    setError(''); setSuccess(''); setPayingBookingId(booking.id);
    try {
      const { data: order, error: orderError } = await supabase.functions.invoke('timemate-create-payment-order', { body: { booking_id: booking.id } });
      if (orderError) throw orderError;
      if (order?.error) throw new Error(order.error);
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = resolve; script.onerror = () => reject(new Error('Razorpay Checkout could not be loaded. Check your internet connection.'));
          document.body.appendChild(script);
        });
      }
      const checkout = new window.Razorpay({
        key: order.key_id, amount: order.amount, currency: order.currency,
        name: order.name, description: order.description, order_id: order.order_id,
        prefill: order.prefill || {}, theme: { color: '#6d5dfc' },
        handler: async (response) => {
          try {
            const { data: verified, error: verifyError } = await supabase.functions.invoke('timemate-verify-payment', { body: response });
            if (verifyError) throw verifyError;
            if (!verified?.ok) throw new Error(verified?.error || 'Payment verification is still pending. Refresh after a moment.');
            await loadBookings();
            setSuccess('Payment verified successfully. Your receipt and booking payment record are now available.');
          } catch (verifyError) { setError(getErrorMessage(verifyError)); }
          finally { setPayingBookingId(null); }
        },
        modal: { ondismiss: () => setPayingBookingId(null) }
      });
      checkout.on('payment.failed', (response) => { setError(response.error?.description || 'Payment failed. You can retry after checking your booking.'); setPayingBookingId(null); });
      checkout.open();
    } catch (err) { setError(getErrorMessage(err)); setPayingBookingId(null); }
  }

  /* ==========================================
     UPDATE BOOKING STATUS
  ========================================== */

  async function updateBookingStatus(bookingId, newStatus) {
    if (!user?.id) return;

    const allowedStatuses = [
      'confirmed',
      'rejected',
      'cancelled'
    ];

    if (!allowedStatuses.includes(newStatus)) {
      setError('Invalid booking status.');
      return;
    }

    const booking = bookings.find((item) => item.id === bookingId);
    if (!booking) {
      setError('Booking not found. Refresh your bookings and try again.');
      return;
    }

    const isCustomer = booking.customer_id === user.id;
    const isAssignedCompanion = booking.companion_id === companionProfile?.id;
    const validForCustomer = isCustomer && newStatus === 'cancelled'
      && ['pending', 'confirmed'].includes(booking.status);
    const validForCompanion = isAssignedCompanion && (
      (booking.status === 'pending' && ['confirmed', 'rejected'].includes(newStatus))
    );
    if (!validForCustomer && !validForCompanion) {
      setError('You cannot perform this action for this booking or its current status.');
      return;
    }

    if (['cancelled', 'rejected'].includes(newStatus)) {
      const confirmed = window.confirm(
        newStatus === 'cancelled'
          ? 'Are you sure you want to cancel this booking?'
          : 'Are you sure you want to reject this booking request?'
      );
      if (!confirmed) return;
    }

    setError('');
    setSuccess('');

    try {
      // RLS and the database trigger remain the final authority for transitions.
      const { data: updatedBooking, error: updateError } = await supabase
        .from('bookings')
        .update({ status: newStatus })
        .eq('id', bookingId)
        .eq('status', booking.status)
        .select('id,status')
        .maybeSingle();

      if (updateError) throw updateError;
      if (!updatedBooking?.id) {
        throw new Error('Booking was not updated. It may have changed already; refresh and check its latest status.');
      }

      // SMS is best-effort; failed SMS never rolls back the saved booking.
      const { data: smsResult, error: smsError } = await supabase.functions.invoke('timemate-sms', {
        body: { booking_id: bookingId, event: 'booking_status', status: newStatus }
      });
      if (smsError) console.warn('TimeMate booking status SMS was not sent:', smsError.message);
      else if (smsResult?.sent === false) console.info('TimeMate booking SMS status:', smsResult.message || smsResult.reason);

      await loadBookings();
      setSuccess('Booking status updated.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function requestBookingCompletion(bookingId) {
    if (!user?.id || !companionProfile?.id) return;
    const booking = bookings.find((item) => item.id === bookingId);
    if (!booking || booking.companion_id !== companionProfile.id || booking.status !== 'confirmed' || booking.companion_completed_at) {
      setError('This booking is not ready for completion confirmation.');
      return;
    }
    if (!booking.financial || booking.financial.payment_status !== 'paid') {
      setError('The customer must complete the confirmed-booking payment before you can submit completion.');
      return;
    }
    if (!window.confirm('Mark this booking as completed? The customer must confirm it before it is finally completed.')) return;
    setError('');
    setSuccess('');
    try {
      const { data, error: updateError } = await supabase
        .from('bookings')
        .update({ companion_completed_at: new Date().toISOString() })
        .eq('id', bookingId)
        .eq('status', 'confirmed')
        .is('companion_completed_at', null)
        .select('id,companion_completed_at')
        .maybeSingle();
      if (updateError) throw updateError;
      if (!data?.id) throw new Error('Completion request was not saved. Refresh and check the latest booking status.');
      await loadBookings();
      setSuccess('Completion submitted. Waiting for customer confirmation.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function confirmBookingCompletion(bookingId) {
    if (!user?.id) return;
    const booking = bookings.find((item) => item.id === bookingId);
    if (!booking || booking.customer_id !== user.id || booking.status !== 'confirmed' || !booking.companion_completed_at || booking.customer_completed_at) {
      setError('This booking is not waiting for your completion confirmation.');
      return;
    }
    if (!booking.financial || booking.financial.payment_status !== 'paid') {
      setError('Complete the booking payment before confirming service completion.');
      return;
    }
    if (!window.confirm('Confirm that this booking/service has been completed?')) return;
    setError('');
    setSuccess('');
    try {
      const { data, error: updateError } = await supabase
        .from('bookings')
        .update({ status: 'completed', customer_completed_at: new Date().toISOString() })
        .eq('id', bookingId)
        .eq('status', 'confirmed')
        .not('companion_completed_at', 'is', null)
        .is('customer_completed_at', null)
        .select('id,status,customer_completed_at')
        .maybeSingle();
      if (updateError) throw updateError;
      if (!data?.id) throw new Error('Booking was not confirmed as completed. Refresh and check its latest status.');
      await loadBookings();
      setSuccess('Booking completed successfully. Thank you for confirming.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  /* ==========================================
     MARK NOTIFICATION AS READ
  ========================================== */

  async function markNotificationRead(notificationId) {
    if (!user?.id) return;

    try {
      const { error: notificationError } = await supabase
        .from('timemate_notifications')
        .update({ is_read: true })
        .eq('id', notificationId)
        .eq('user_id', user.id);

      if (notificationError) throw notificationError;

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notificationId
            ? { ...item, is_read: true }
            : item
        )
      );
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  /* ==========================================
     MARK ALL NOTIFICATIONS AS READ
  ========================================== */

  async function markAllNotificationsRead() {
    if (!user?.id) return;

    try {
      const { error: notificationError } = await supabase
        .from('timemate_notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (notificationError) throw notificationError;

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          is_read: true
        }))
      );

      setSuccess('All notifications marked as read.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  /* ==========================================
     TOGGLE COMPANION AVAILABILITY
  ========================================== */

  async function toggleAvailability() {
    if (!user?.id || !companionProfile) return;

    const nextValue = !companionProfile.is_available;

    try {
      const { error: availabilityError } = await supabase
        .from('companion_profiles')
        .update({ is_available: nextValue })
        .eq('user_id', user.id);

      if (availabilityError) throw availabilityError;

      setCompanionProfile((previous) => ({
        ...previous,
        is_available: nextValue
      }));

      setSuccess(
        nextValue
          ? 'You are now available.'
          : 'You are now unavailable.'
      );

      await loadCompanions();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  /* ==========================================
     TOGGLE FAVORITE
  ========================================== */

  async function toggleFavorite(companionId) {
    if (!user?.id) {
      setError('Please sign in to save favorites.');
      return;
    }

    try {
      const { data: existing, error: findError } = await supabase
        .from('favorites')
        .select('id')
        .eq('user_id', user.id)
        .eq('companion_id', companionId)
        .maybeSingle();

      if (findError) throw findError;

      if (existing) {
        const { error: deleteError } = await supabase
          .from('favorites')
          .delete()
          .eq('id', existing.id);

        if (deleteError) throw deleteError;

        setSuccess('Removed from favorites.');
      } else {
        const { error: insertError } = await supabase
          .from('favorites')
          .insert({
            user_id: user.id,
            companion_id: companionId
          });

        if (insertError) throw insertError;

        setSuccess('Added to favorites.');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }
    /* ==========================================
     OPEN PRIVATE CONVERSATION
  ========================================== */

  async function searchChatUsers(event) {
    event?.preventDefault();
    const query = chatSearchText.trim();
    if (query.length < 2) {
      setChatSearchResults([]);
      setChatSearchDone(false);
      setError('Search with at least 2 characters.');
      return;
    }
    setChatSearchLoading(true);
    setChatSearchDone(false);
    setError('');
    try {
      const { data, error: searchError } = await supabase.rpc('timemate_search_chat_users', { p_query: query, p_limit: 20 });
      if (searchError) throw searchError;
      const rows = data || [];
      setChatSearchResults(rows.map((person) => {
        const connection = connections.find((item) => item.other_user_id === person.id);
        const request = connectionRequests.find((item) =>
          (item.sender_id === user.id && item.receiver_id === person.id) ||
          (item.receiver_id === user.id && item.sender_id === person.id)
        );
        return { ...person, connection_status: connection || request?.status === 'accepted' ? 'connected' : request?.status === 'pending' ? (request.sender_id === user.id ? 'sent' : 'received') : 'none', request_id: request?.id || null };
      }));
      setChatSearchDone(true);
    } catch (err) {
      setError(getErrorMessage(err));
      setChatSearchResults([]);
    } finally {
      setChatSearchLoading(false);
    }
  }

  async function sendConnectionRequest(targetUserId) {
    if (!user?.id || !targetUserId || targetUserId === user.id) return;
    setError('');
    setSuccess('');
    try {
      const existing = connectionRequests.find((item) =>
        item.sender_id === user.id &&
        item.receiver_id === targetUserId &&
        ['pending', 'accepted'].includes(item.status)
      );
      if (existing) {
        setSuccess(existing.status === 'accepted' ? 'You are already connected.' : 'Connection request already sent.');
        return;
      }
      const { error: insertError } = await supabase
        .from('timemate_connection_requests')
        .insert({ sender_id: user.id, receiver_id: targetUserId, status: 'pending' });
      if (insertError) throw insertError;

      await supabase.from('timemate_notifications').insert({
        user_id: targetUserId,
        title: 'New connection request',
        message: `${profile?.full_name || 'A TimeMate member'} sent you a connection request.`,
        type: 'connection_request'
      });

      await loadConnectionsData();
      await loadNotifications();
      setSuccess('Connection request sent successfully.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function openMemberProfile(profileRow) {
    if (!profileRow?.id) return;
    setSelectedProfilePreview(profileRow);
    setSelectedProfilePosts([]);
    if (!profileRow.is_full_access) return;
    setSelectedProfilePostsLoading(true);
    try {
      const { data, error: postsError } = await supabase.from('timemate_posts')
        .select('id,body,media_path,created_at,song_title')
        .eq('author_id', profileRow.id)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(20);
      if (postsError) throw postsError;
      setSelectedProfilePosts(data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSelectedProfilePostsLoading(false);
    }
  }

  async function requestFullProfileAccess(profileOwnerId) {
    if (!user?.id || !profileOwnerId || profileOwnerId === user.id) return;
    try {
      const { error: requestError } = await supabase.from('timemate_profile_access_requests').insert({
        requester_id: user.id, profile_owner_id: profileOwnerId, status: 'pending'
      });
      if (requestError) throw requestError;
      await supabase.from('timemate_notifications').insert({
        user_id: profileOwnerId,
        title: 'Full profile access request',
        message: `${profile?.full_name || 'A TimeMate member'} requested permission to view your full profile and posts.`,
        type: 'profile_access_request'
      });
      await loadConnectionsData();
      setSuccess('Full profile access request sent.');
    } catch (err) {
      setError(err.code === '23505' ? 'A pending access request already exists.' : getErrorMessage(err));
    }
  }

  async function respondToProfileAccessRequest(requestId, status) {
    if (!['approved', 'rejected', 'revoked'].includes(status)) return;
    try {
      const { error: updateError } = await supabase.from('timemate_profile_access_requests')
        .update({ status, responded_at: new Date().toISOString() })
        .eq('id', requestId)
        .eq('profile_owner_id', user.id);
      if (updateError) throw updateError;
      const request = profileAccessRequests.find((item) => item.id === requestId);
      if (request?.requester_id && status !== 'revoked') {
        await supabase.from('timemate_notifications').insert({
          user_id: request.requester_id,
          title: status === 'approved' ? 'Profile access approved' : 'Profile access declined',
          message: status === 'approved' ? 'Your full profile access request was approved.' : 'Your full profile access request was declined.',
          type: 'profile_access_update'
        });
      }
      await loadConnectionsData();
      if (selectedProfilePreview?.id) {
        const [fresh] = await loadProfilePreviews([selectedProfilePreview.id]);
        if (fresh) setSelectedProfilePreview(fresh);
      }
      setSuccess(status === 'approved' ? 'Full profile access approved.' : status === 'revoked' ? 'Full profile access revoked.' : 'Request declined.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function respondToConnectionRequest(requestId, status) {
    if (!user?.id || !requestId || !['accepted', 'rejected'].includes(status)) return;
    setError('');
    setSuccess('');
    try {
      const request = connectionRequests.find((item) => item.id === requestId);
      const { error: updateError } = await supabase
        .from('timemate_connection_requests')
        .update({ status, responded_at: new Date().toISOString() })
        .eq('id', requestId)
        .eq('receiver_id', user.id)
        .eq('status', 'pending');
      if (updateError) throw updateError;

      if (request?.sender_id) {
        await supabase.from('timemate_notifications').insert({
          user_id: request.sender_id,
          title: status === 'accepted' ? 'Connection request accepted' : 'Connection request declined',
          message: `${profile?.full_name || 'A TimeMate member'} ${status === 'accepted' ? 'accepted' : 'declined'} your connection request.`,
          type: 'connection_update'
        });
      }
      await loadConnectionsData();
      await loadNotifications();
      setSuccess(status === 'accepted' ? 'Connection accepted. You are now connected.' : 'Connection request declined.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function openConversation(booking) {
    if (!user?.id || !booking) return;

    setError('');
    setSuccess('');

    try {
      if (booking.other_user_id && !booking.customer_id && !booking.companion_id) {
        const otherUserId = booking.other_user_id;
        if (otherUserId === user.id) throw new Error('You cannot chat with your own account.');
        const [participantA, participantB] = [user.id, otherUserId].sort();
        const { data: existingConnectionChat, error: lookupConnectionChatError } = await supabase
          .from('conversations')
          .select('*')
          .or('and(participant_a.eq.' + participantA + ',participant_b.eq.' + participantB + '),and(participant_a.eq.' + participantB + ',participant_b.eq.' + participantA + ')')
          .maybeSingle();
        if (lookupConnectionChatError) throw lookupConnectionChatError;

        let conversation = existingConnectionChat;
        if (!conversation) {
          const { data, error: createConnectionChatError } = await supabase
            .from('conversations')
            .insert({
              participant_a: participantA,
              participant_b: participantB,
              booking_id: null,
              customer_id: null,
              companion_id: null
            })
            .select()
            .single();
          if (createConnectionChatError?.code === '23505') {
            const { data: duplicateConversation, error: reloadError } = await supabase
              .from('conversations')
              .select('*')
              .or('and(participant_a.eq.' + participantA + ',participant_b.eq.' + participantB + '),and(participant_a.eq.' + participantB + ',participant_b.eq.' + participantA + ')')
              .maybeSingle();
            if (reloadError) throw reloadError;
            if (!duplicateConversation) throw createConnectionChatError;
            conversation = duplicateConversation;
          } else if (createConnectionChatError) {
            throw createConnectionChatError;
          } else {
            conversation = data;
          }
        }
        const [partnerProfile] = await loadProfilePreviews([otherUserId]);

        setSelectedConversation({ ...conversation, other_profile: partnerProfile || null });
        setActiveTab('chat');
        await loadConversations();
        await loadMessages(conversation.id);
        return;
      }

      if (booking.status !== 'confirmed') {
        throw new Error(
          'Private chat is available only after a booking is confirmed.'
        );
      }

      // bookings.companion_id is a companion_profiles.id.
      // conversations.companion_id and participants use auth user IDs.
      const { data: companionRow, error: companionLookupError } = await supabase
        .from('companion_profiles')
        .select('user_id')
        .eq('id', booking.companion_id)
        .maybeSingle();

      if (companionLookupError) throw companionLookupError;
      if (!companionRow?.user_id) {
        throw new Error('The companion account for this booking could not be found.');
      }

      const companionUserId = companionRow.user_id;
      const participantA = booking.customer_id;
      const participantB = companionUserId;

      // One conversation is allowed per pair, even when they also have a booking.
      // Reuse the existing connection conversation instead of inserting a duplicate.
      const { data: existing, error: findError } = await supabase
        .from('conversations')
        .select('*')
        .or(`and(participant_a.eq.${participantA},participant_b.eq.${participantB}),and(participant_a.eq.${participantB},participant_b.eq.${participantA})`)
        .maybeSingle();

      if (findError) throw findError;

      let conversation = existing;

      if (!conversation) {
        const { data, error: createError } = await supabase
          .from('conversations')
          .insert({
            booking_id: booking.id,
            customer_id: booking.customer_id,
            companion_id: companionUserId,
            participant_a: participantA,
            participant_b: participantB
          })
          .select()
          .single();

        if (createError?.code === '23505') {
          const { data: duplicateConversation, error: reloadError } = await supabase
            .from('conversations')
            .select('*')
            .or(`and(participant_a.eq.${participantA},participant_b.eq.${participantB}),and(participant_a.eq.${participantB},participant_b.eq.${participantA})`)
            .maybeSingle();
          if (reloadError) throw reloadError;
          if (!duplicateConversation) throw createError;
          conversation = duplicateConversation;
        } else if (createError) {
          throw createError;
        } else {
          conversation = data;
        }
      }

      const otherBookingUserId = user.id === booking.customer_id
        ? companionUserId
        : booking.customer_id;
      const [bookingPartnerProfile] = await loadProfilePreviews([otherBookingUserId]);

      setSelectedConversation({ ...conversation, other_profile: bookingPartnerProfile || null });
      setActiveTab('chat');
      await loadConversations();
      await loadMessages(conversation.id);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  /* ==========================================
     LOAD PRIVATE MESSAGES
  ========================================== */

  const loadMessages = useCallback(async (conversationId) => {
    if (!conversationId) return;
    // Ignore late responses from an older chat when the user switches conversations quickly.
    const requestSequence = ++messageLoadSequenceRef.current;

    try {
      const { data, error: messageError } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (messageError) throw messageError;

      const rows = data || [];
      if (rows.length) {
        const ids = rows.map((item) => item.id);
        const [{ data: reactions, error: reactionError }, { data: receipts, error: receiptError }] = await Promise.all([
          supabase.from('message_reactions').select('message_id,user_id,reaction').in('message_id', ids),
          supabase.from('message_receipts').select('message_id,user_id,delivered_at,read_at').in('message_id', ids)
        ]);
        if (reactionError) throw reactionError;
        if (receiptError) throw receiptError;
        const enriched = await Promise.all(rows.map(async (item) => {
          let signedMediaUrl = null;
          if (item.media_url) {
            const { data: signed } = await supabase.storage.from('timemate-chat-media').createSignedUrl(item.media_url, 3600);
            signedMediaUrl = signed?.signedUrl || null;
          }
          return {
            ...item,
            signed_media_url: signedMediaUrl,
            reactions: (reactions || []).filter((reaction) => reaction.message_id === item.id),
            receipts: (receipts || []).filter((receipt) => receipt.message_id === item.id)
          };
        }));
        if (requestSequence !== messageLoadSequenceRef.current) return;
        setMessages(enriched);
        if (user?.id) {
          const unread = rows.filter((item) => item.sender_id !== user.id && !(receipts || []).some((receipt) => receipt.message_id === item.id && receipt.user_id === user.id && receipt.read_at));
          if (unread.length) {
            const now = new Date().toISOString();
            const { error: receiptUpdateError } = await supabase.from('message_receipts').upsert(
              unread.map((item) => ({ message_id: item.id, user_id: user.id, delivered_at: now, read_at: now })),
              { onConflict: 'message_id,user_id' }
            );
            if (receiptUpdateError) throw receiptUpdateError;
          }
        }
      } else {
        if (requestSequence !== messageLoadSequenceRef.current) return;
        setMessages([]);
      }
    } catch (err) {
      if (requestSequence === messageLoadSequenceRef.current) setError(getErrorMessage(err));
    }
  }, [user?.id]);

  /* ==========================================
     SEND MESSAGE
  ========================================== */


  async function toggleMessageReaction(message, reaction) {
    if (!user?.id || !message?.id) return;
    const mine = (message.reactions || []).find((item) => item.user_id === user.id);
    try {
      if (mine?.reaction === reaction) {
        const { error } = await supabase.from('message_reactions').delete().eq('message_id', message.id).eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('message_reactions').upsert({ message_id: message.id, user_id: user.id, reaction }, { onConflict: 'message_id,user_id' });
        if (error) throw error;
      }
      await loadMessages(selectedConversation?.id);
    } catch (err) { setError(getErrorMessage(err)); }
  }

  async function updateTypingStatus(isTyping) {
    if (!user?.id || !selectedConversation?.id) return;
    try {
      const { error } = await supabase.from('chat_typing_status').upsert({
        conversation_id: selectedConversation.id,
        user_id: user.id,
        is_typing: Boolean(isTyping),
        updated_at: new Date().toISOString()
      }, { onConflict: 'conversation_id,user_id' });
      if (error) throw error;
    } catch (err) { console.warn('Typing status could not be updated:', err.message); }
  }

  async function updateChatPreference(key, value) {
    if (!user?.id || !selectedConversation?.id || !['is_pinned','is_archived','is_muted'].includes(key)) return;
    const next = { ...chatPreferences, [key]: Boolean(value) };
    setChatPreferences(next);
    try {
      const { error } = await supabase.from('chat_user_preferences').upsert({
        user_id: user.id, conversation_id: selectedConversation.id, ...next, updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,conversation_id' });
      if (error) throw error;
      setConversations((current) => current.some((item) => item.id === selectedConversation.id)
        ? current.map((item) => item.id === selectedConversation.id ? { ...item, ...next } : item)
        : [...current, { ...selectedConversation, ...next }]);
      setSuccess(uiLanguage === 'hi' ? (value ? 'चैट प्राथमिकता अपडेट हो गई।' : 'चैट प्राथमिकता हटा दी गई।') : (value ? 'Chat preference updated.' : 'Chat preference removed.'));
      if (key === 'is_archived' && value) {
        setSelectedConversation(null);
        setMessages([]);
      }
    } catch (err) { setChatPreferences(chatPreferences); setError(getErrorMessage(err)); }
  }

  async function forwardChatMessage(message) {
    if (!user?.id || !message?.id) return;
    const targets = connections.filter((item) => item.other_user_id && item.other_user_id !== user.id);
    if (!targets.length) { setError('Connect with a member before forwarding a message.'); return; }
    const choice = window.prompt((uiLanguage === 'hi' ? 'यह संदेश किस जुड़े हुए सदस्य को भेजना है? नंबर दर्ज करें:\n' : 'Forward this text message to which connected member? Enter a number:\n') + targets.map((item, index) => (index + 1) + '. ' + (item.other_profile?.full_name || (uiLanguage === 'hi' ? 'TimeMate सदस्य' : 'TimeMate member'))).join('\n'));
    if (choice === null) return;
    const target = targets[Number(choice) - 1];
    if (!target) { setError('Please enter a valid member number.'); return; }
    try {
      const [participantA, participantB] = [user.id, target.other_user_id].sort();
      const { data: existing, error: lookupError } = await supabase.from('conversations').select('*')
        .or('and(participant_a.eq.' + participantA + ',participant_b.eq.' + participantB + '),and(participant_a.eq.' + participantB + ',participant_b.eq.' + participantA + ')')
        .maybeSingle();
      if (lookupError) throw lookupError;
      let conversation = existing;
      if (!conversation) {
        const { data, error } = await supabase.from('conversations').insert({
          participant_a: participantA, participant_b: participantB, booking_id: null, customer_id: null, companion_id: null
        }).select().single();
        if (error?.code === '23505') {
          const { data: duplicateConversation, error: reloadError } = await supabase.from('conversations').select('*')
            .or('and(participant_a.eq.' + participantA + ',participant_b.eq.' + participantB + '),and(participant_a.eq.' + participantB + ',participant_b.eq.' + participantA + ')')
            .maybeSingle();
          if (reloadError) throw reloadError;
          if (!duplicateConversation) throw error;
          conversation = duplicateConversation;
        } else if (error) {
          throw error;
        } else {
          conversation = data;
        }
      }
      const { error: forwardError } = await supabase.from('messages').insert({
        conversation_id: conversation.id, sender_id: user.id,
        message_text: message.message_text || '[Forwarded message]',
        message_type: 'text', forwarded_from_message_id: message.id
      });
      if (forwardError) throw forwardError;
      setSelectedConversation({ ...conversation, other_profile: target.other_profile || null });
      setActiveTab('chat');
      setMessageActionTarget(null);
      await loadMessages(conversation.id);
      setSuccess(uiLanguage === 'hi' ? (target.other_profile?.full_name || 'आपके कनेक्शन') + ' को संदेश फ़ॉरवर्ड किया गया।' : 'Message forwarded to ' + (target.other_profile?.full_name || 'your connection') + '.');
    } catch (err) { setError(getErrorMessage(err)); }
  }

  async function blockChatPartner() {
    const targetId = selectedConversation?.other_profile?.id;
    if (!user?.id || !targetId || !window.confirm(uiLanguage === 'hi' ? 'इस सदस्य को ब्लॉक करें? इसके बाद वे इस चैट में संदेश नहीं भेज पाएँगे।' : 'Block this member? They will no longer be able to send messages in this chat.')) return;
    try {
      const { error } = await supabase.from('chat_user_blocks').insert({ blocker_id: user.id, blocked_id: targetId });
      if (error) throw error;
      setSelectedConversation(null); setMessages([]);
      setSuccess('Member blocked.');
    } catch (err) { setError(getErrorMessage(err)); }
  }

  async function reportChatPartner() {
    const targetId = selectedConversation?.other_profile?.id;
    if (!user?.id || !targetId || !selectedConversation?.id) return;
    const reason = window.prompt('Why are you reporting this member?');
    if (!reason?.trim()) return;
    try {
      const { error } = await supabase.from('chat_reports').insert({
        reporter_id: user.id, reported_user_id: targetId, conversation_id: selectedConversation.id,
        reason: reason.trim().slice(0, 300), details: '', status: 'open'
      });
      if (error) throw error;
      setSuccess('Report submitted to the safety team.');
    } catch (err) { setError(getErrorMessage(err)); }
  }

  async function startVoiceRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported in this browser. You can attach an audio file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((type) => MediaRecorder.isTypeSupported(type)) || '';
      voiceStreamRef.current = stream;
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      voiceChunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data?.size) voiceChunksRef.current.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        voiceStreamRef.current = null;
        if (!voiceChunksRef.current.length) return;
        const blob = new Blob(voiceChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const extension = blob.type.includes('ogg') ? 'ogg' : 'webm';
        const file = new File([blob], 'voice-message-' + Date.now() + '.' + extension, { type: blob.type });
        if (file.size > 25 * 1024 * 1024) { setError('Voice message is too large. Please record a shorter message.'); return; }
        setMessageFile(file);
        setSuccess('Voice message recorded. Review it and press Send.');
      };
      voiceRecorderRef.current = recorder;
      recorder.start();
      setVoiceRecording(true);
      setError('');
      setSuccess('Recording voice message… Press Stop when finished.');
    } catch (recordError) {
      setError(recordError?.name === 'NotAllowedError' ? 'Microphone permission was denied. Allow microphone access to record a voice message.' : getErrorMessage(recordError));
    }
  }

  function stopVoiceRecording() {
    const recorder = voiceRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    voiceRecorderRef.current = null;
    setVoiceRecording(false);
  }

  function cancelVoiceRecording() {
    const recorder = voiceRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.ondataavailable = null;
      recorder.onstop = () => {};
      recorder.stop();
    }
    voiceStreamRef.current?.getTracks?.().forEach((track) => track.stop());
    voiceStreamRef.current = null;
    voiceRecorderRef.current = null;
    voiceChunksRef.current = [];
    setVoiceRecording(false);
    setSuccess('');
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (!user?.id || !selectedConversation?.id) return;
    const content = messageText.trim();
    const file = messageFile;
    if (!content && !file) return;
    if (content.length > 3000) { setError('Message is too long. Maximum 3000 characters.'); return; }
    if (file && file.size > 25 * 1024 * 1024) { setError('Chat attachments must be 25 MB or smaller.'); return; }
    setError('');
    if (messageSending) return;
    setMessageSending(true);
    let uploadedMediaPath = null;
    try {
      let mediaPath = null;
      let messageType = 'text';
      if (file) {
        const allowed = ['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','audio/webm','audio/ogg','audio/mpeg','application/pdf','text/plain'];
        if (!allowed.includes(file.type)) throw new Error('This file type is not supported in chat.');
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'attachment';
        mediaPath = user.id + '/' + selectedConversation.id + '/' + Date.now() + '-' + safeName;
        const { error: uploadError } = await supabase.storage.from('timemate-chat-media').upload(mediaPath, file, { upsert: false, contentType: file.type });
        if (uploadError) throw uploadError;
        uploadedMediaPath = mediaPath;
        messageType = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'voice' : 'file';
      }
      const fallbackText = file ? (messageType === 'image' ? '[Image]' : messageType === 'video' ? '[Video]' : messageType === 'voice' ? '[Voice message]' : '[File]') + ' ' + file.name : content;
      const { error: sendError } = await supabase.from('messages').insert({
        conversation_id: selectedConversation.id,
        sender_id: user.id,
        message_text: content || fallbackText,
        message_type: messageType,
        media_url: mediaPath,
        media_name: file?.name || null,
        media_mime_type: file?.type || null,
        reply_to_message_id: replyToMessage?.id || null
      });
      if (sendError) throw sendError;
      setMessageText('');
      setMessageFile(null);
      if (messageFileInputRef.current) messageFileInputRef.current.value = '';
      setReplyToMessage(null);
      await updateTypingStatus(false);
      await loadMessages(selectedConversation.id);
    } catch (err) {
      if (uploadedMediaPath) {
        try { await supabase.storage.from('timemate-chat-media').remove([uploadedMediaPath]); } catch { /* orphan cleanup is best-effort */ }
      }
      setError(getErrorMessage(err) + ' Your message is still here; check the connection and press Send to retry.');
    } finally {
      setMessageSending(false);
    }
  }

  async function handleMessageAction(action, message) {
    if (!message || !user?.id) return;
    setMessageActionTarget(null);
    setError('');

    try {
      if (action === 'edit') {
        if (message.sender_id !== user.id) return;
        const revisedText = window.prompt(uiLanguage === 'hi' ? 'अपना संदेश संपादित करें:' : 'Edit your message:', message.message_text || '');
        if (revisedText === null) return;
        const content = revisedText.trim();
        if (!content) {
          setError('Message cannot be empty.');
          return;
        }
        if (content.length > 3000) {
          setError('Message is too long. Maximum 3000 characters.');
          return;
        }
        const { error: editError } = await supabase
          .from('messages')
          .update({ message_text: content, edited_at: new Date().toISOString() })
          .eq('id', message.id)
          .eq('sender_id', user.id);
        if (editError) throw editError;
      } else if (action === 'delete_everyone') {
        if (message.sender_id !== user.id) return;
        if (!window.confirm(uiLanguage === 'hi' ? 'क्या यह संदेश सभी के लिए हटाना है?' : 'Delete this message for everyone?')) return;
        const { error: deleteError } = await supabase
          .from('messages')
          .update({ deleted_for_everyone: true, message_text: 'This message was deleted.' })
          .eq('id', message.id)
          .eq('sender_id', user.id);
        if (deleteError) throw deleteError;
      } else if (action === 'delete_me') {
        const { error: hideError } = await supabase
          .from('message_hidden_for_me')
          .upsert({ message_id: message.id, user_id: user.id }, { onConflict: 'message_id,user_id', ignoreDuplicates: true });
        if (hideError) throw hideError;
      }
      if (selectedConversation?.id) await loadMessages(selectedConversation.id);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function startMessageLongPress(message) {
    if (messageLongPressTimer.current) clearTimeout(messageLongPressTimer.current);
    messageLongPressTimer.current = setTimeout(() => setMessageActionTarget(message), 550);
  }

  function cancelMessageLongPress() {
    if (messageLongPressTimer.current) clearTimeout(messageLongPressTimer.current);
    messageLongPressTimer.current = null;
  }


  useEffect(() => {
    if (!selectedConversation?.id || !user?.id) {
      setChatTyping(false);
      setChatPreferences({ is_pinned: false, is_archived: false, is_muted: false });
      return undefined;
    }
    let cancelled = false;
    async function loadChatPreferences() {
      const [{ data: preference, error }, { data: typingRow }] = await Promise.all([
        supabase.from('chat_user_preferences').select('is_pinned,is_archived,is_muted')
          .eq('user_id', user.id).eq('conversation_id', selectedConversation.id).maybeSingle(),
        supabase.from('chat_typing_status').select('user_id,is_typing,updated_at')
          .eq('conversation_id', selectedConversation.id).neq('user_id', user.id).maybeSingle()
      ]);
      if (!cancelled && !error) setChatPreferences(preference || { is_pinned: false, is_archived: false, is_muted: false });
      if (!cancelled) setChatTyping(Boolean(typingRow?.is_typing) && Date.now() - new Date(typingRow.updated_at).getTime() < 8000);
    }
    loadChatPreferences();
    const conversationId = selectedConversation.id;
    const channel = supabase.channel('tm-typing-' + conversationId + '-' + user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_typing_status', filter: 'conversation_id=eq.' + conversationId }, (payload) => {
        const row = payload.new;
        if (row?.user_id !== user.id) setChatTyping(Boolean(row?.is_typing) && Date.now() - new Date(row.updated_at).getTime() < 8000);
      }).subscribe();
    return () => {
      cancelled = true;
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      supabase.from('chat_typing_status').upsert({
        conversation_id: conversationId, user_id: user.id, is_typing: false, updated_at: new Date().toISOString()
      }, { onConflict: 'conversation_id,user_id' }).then(() => {});
      supabase.removeChannel(channel);
    };
  }, [selectedConversation?.id, user?.id]);

  /* ==========================================
     REALTIME MESSAGE SUBSCRIPTION
  ========================================== */

  useEffect(() => {
    if (!selectedConversation?.id) return;

    const conversationId = selectedConversation.id;
    const partnerId = selectedConversation.other_profile?.id;
    let channel = supabase
      .channel('timemate-chat-' + conversationId + '-' + (user?.id || 'member'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + conversationId },
        () => loadMessages(conversationId));

    if (partnerId) {
      channel = channel
        .on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions', filter: 'user_id=eq.' + partnerId },
          () => loadMessages(conversationId))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'message_receipts', filter: 'user_id=eq.' + partnerId },
          () => loadMessages(conversationId));
    }

    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedConversation?.id, selectedConversation?.other_profile?.id, user?.id, loadMessages]);

  /* ==========================================
     SOCIAL HOME FEED
  ========================================== */

  async function loadSocialFeed() {
    if (!user?.id) return;
    setSocialFeedLoading(true);
    try {
      // Public feed is intentionally separate from private profile-post access.
      const { data: posts, error: postsError } = await supabase
        .rpc('timemate_get_public_feed', { p_limit: 50 });
      if (postsError) throw postsError;

      const postRows = posts || [];
      const postIds = postRows.map((post) => post.id);
      if (!postIds.length) {
        setSocialPosts([]);
        return;
      }

      const [{ data: likes, error: likesError }, { data: comments, error: commentsError }] = await Promise.all([
        supabase.from('timemate_post_likes').select('post_id,user_id').in('post_id', postIds),
        supabase.from('timemate_post_comments').select('*').in('post_id', postIds).eq('status', 'active').order('created_at', { ascending: true })
      ]);
      if (likesError) throw likesError;
      if (commentsError) throw commentsError;

      const peopleIds = [...new Set([
        ...postRows.map((post) => post.author_id),
        ...(comments || []).map((comment) => comment.user_id)
      ])];
      const people = await loadProfilePreviews(peopleIds);
      const peopleMap = new Map(people.map((person) => [person.id, person]));

      setSocialPosts(postRows.map((post) => ({
        ...post,
        author: peopleMap.get(post.author_id) || null,
        likes: (likes || []).filter((like) => like.post_id === post.id),
        comments: (comments || [])
          .filter((comment) => comment.post_id === post.id)
          .map((comment) => ({ ...comment, author: peopleMap.get(comment.user_id) || null }))
      })));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSocialFeedLoading(false);
    }
  }

  async function createSocialPost(event) {
    event.preventDefault();
    const body = socialPostDraft.trim();
    const mediaFile = socialPostMediaFile;
    const songFile = socialPostSongFile;
    const songTitle = socialPostSongTitle.trim();
    const songUrl = socialPostSongUrl.trim();
    if ((!body && !mediaFile && !songFile && !songUrl) || !user?.id) return;
    if (songUrl) {
      try {
        if (new URL(songUrl).protocol !== 'https:') throw new Error('Use a secure HTTPS song link.');
      } catch (urlError) {
        setError(urlError.message || 'Enter a valid song link.');
        return;
      }
    }
    setError('');
    setSuccess('');
    try {
      let mediaPath = null;
      if (mediaFile) {
        const isImage = mediaFile.type.startsWith('image/');
        const isVideo = mediaFile.type.startsWith('video/');
        if (!isImage && !isVideo) throw new Error('Choose an image or video file.');
        const maxBytes = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
        if (mediaFile.size > maxBytes) {
          throw new Error(isVideo ? 'Video must be 50 MB or smaller.' : 'Image must be 10 MB or smaller.');
        }
        const extension = mediaFile.name.split('.').pop()?.toLowerCase() || (isVideo ? 'mp4' : 'jpg');
        mediaPath = `${user.id}/posts/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from('timemate-social-media')
          .upload(mediaPath, mediaFile, { cacheControl: '3600', upsert: false, contentType: mediaFile.type });
        if (uploadError) throw uploadError;
      }

      let songAudioPath = null;
      if (songFile) {
        if (!songFile.type.startsWith('audio/')) throw new Error('Choose a valid audio file.');
        if (songFile.size > 15 * 1024 * 1024) throw new Error('Song audio must be 15 MB or smaller.');
        const songExtension = songFile.name.split('.').pop()?.toLowerCase() || 'mp3';
        songAudioPath = `${user.id}/songs/${Date.now()}-${Math.random().toString(36).slice(2)}.${songExtension}`;
        const { error: songUploadError } = await supabase.storage.from('timemate-social-media').upload(songAudioPath, songFile, { cacheControl: '3600', upsert: false, contentType: songFile.type });
        if (songUploadError) throw songUploadError;
      }

      const { error: insertError } = await supabase
        .from('timemate_posts')
        .insert({
          author_id: user.id,
          author_name_snapshot: displayName,
          author_avatar_url_snapshot: profile?.avatar_url || null,
          body,
          media_path: mediaPath,
          song_title: songTitle || null,
          song_url: songUrl || null,
          song_audio_path: songAudioPath,
          status: 'active'
        });
      if (insertError) throw insertError;
      setSocialPostDraft('');
      setSocialPostMediaFile(null);
      setSocialPostSongTitle('');
      setSocialPostSongUrl('');
      setSocialPostSongFile(null);
      await loadSocialFeed();
      setSuccess('Your post has been shared.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function startEditSocialPost(post) {
    setEditingSocialPostId(post.id);
    setEditSocialPostDraft(post.body || '');
  }

  async function saveSocialPostEdit(postId) {
    if (!user?.id) return;
    const body = editSocialPostDraft.trim();
    if (!body) {
      setError('Post text cannot be empty.');
      return;
    }
    setError('');
    setSuccess('');
    try {
      const { error: updateError } = await supabase
        .from('timemate_posts')
        .update({ body })
        .eq('id', postId)
        .eq('author_id', user.id);
      if (updateError) throw updateError;
      setEditingSocialPostId(null);
      setEditSocialPostDraft('');
      await loadSocialFeed();
      setSuccess('Your post has been updated.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function deleteSocialPost(post) {
    if (!user?.id || post.author_id !== user.id) return;
    if (!window.confirm('Delete this post permanently?')) return;
    setError('');
    setSuccess('');
    try {
      const { error: deleteError } = await supabase
        .from('timemate_posts')
        .delete()
        .eq('id', post.id)
        .eq('author_id', user.id);
      if (deleteError) throw deleteError;
      const postAssets = [post.media_path, post.song_audio_path].filter(Boolean);
      if (postAssets.length) {
        const { error: storageError } = await supabase.storage
          .from('timemate-social-media')
          .remove(postAssets);
        if (storageError) console.warn('Post deleted but media cleanup failed:', storageError.message);
      }
      await loadSocialFeed();
      setSuccess('Your post has been deleted.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function toggleSocialLike(post) {
    if (!user?.id) return;
    const existingLike = post.likes?.find((like) => like.user_id === user.id);
    try {
      if (existingLike) {
        const { error: deleteError } = await supabase
          .from('timemate_post_likes')
          .delete()
          .eq('post_id', post.id)
          .eq('user_id', user.id);
        if (deleteError) throw deleteError;
      } else {
        const { error: insertError } = await supabase
          .from('timemate_post_likes')
          .insert({ post_id: post.id, user_id: user.id });
        if (insertError) throw insertError;
      }
      await loadSocialFeed();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function addSocialComment(event, postId) {
    event.preventDefault();
    const body = String(socialCommentDrafts[postId] || '').trim();
    if (!body || !user?.id) return;
    try {
      const { error: insertError } = await supabase
        .from('timemate_post_comments')
        .insert({ post_id: postId, user_id: user.id, body });
      if (insertError) throw insertError;
      setSocialCommentDrafts((current) => ({ ...current, [postId]: '' }));
      await loadSocialFeed();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function deleteSocialComment(comment) {
    if (!user?.id || comment.user_id !== user.id) return;
    if (!window.confirm('Delete your comment?')) return;
    try {
      const { error: deleteError } = await supabase
        .from('timemate_post_comments')
        .delete()
        .eq('id', comment.id)
        .eq('user_id', user.id);
      if (deleteError) throw deleteError;
      await loadSocialFeed();
      setSuccess('Your comment has been deleted.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function uploadProfilePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/') || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPG, PNG or WEBP image.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5 MB.');
      event.target.value = '';
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setProfilePhotoDraft({ file, previewUrl, width: 0, height: 0 });
    const probe = new Image();
    probe.onload = () => setProfilePhotoDraft((current) => current?.previewUrl === previewUrl ? { ...current, width: probe.naturalWidth, height: probe.naturalHeight } : current);
    probe.src = previewUrl;
    setProfilePhotoFilter('none');
    setProfilePhotoZoom(1);
    setProfilePhotoOffset({ x: 0, y: 0 });
    event.target.value = '';
  }

  function closeProfilePhotoEditor() {
    if (profilePhotoDraft?.previewUrl) URL.revokeObjectURL(profilePhotoDraft.previewUrl);
    setProfilePhotoDraft(null);
    setProfilePhotoFilter('none');
    setProfilePhotoZoom(1);
    setProfilePhotoOffset({ x: 0, y: 0 });
    photoDragRef.current = null;
  }

  function moveProfilePhoto(event) {
    const drag = photoDragRef.current;
    if (!drag) return;
    const scale = 320 / (drag.width || 320);
    const baseScale = Math.max(320 / (profilePhotoDraft?.width || 320), 320 / (profilePhotoDraft?.height || 320));
    const maxX = Math.max(0, ((profilePhotoDraft?.width || 320) * baseScale * profilePhotoZoom - 320) / 2);
    const maxY = Math.max(0, ((profilePhotoDraft?.height || 320) * baseScale * profilePhotoZoom - 320) / 2);
    const x = Math.max(-maxX, Math.min(maxX, drag.offsetX + (event.clientX - drag.startX) * scale));
    const y = Math.max(-maxY, Math.min(maxY, drag.offsetY + (event.clientY - drag.startY) * scale));
    setProfilePhotoOffset({ x, y });
  }

  function startProfilePhotoDrag(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    photoDragRef.current = {
      startX: event.clientX, startY: event.clientY,
      offsetX: profilePhotoOffset.x, offsetY: profilePhotoOffset.y,
      width: rect.width
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function changeProfilePhotoZoom(nextZoom) {
    const baseScale = Math.max(320 / (profilePhotoDraft?.width || 320), 320 / (profilePhotoDraft?.height || 320));
    const maxX = Math.max(0, ((profilePhotoDraft?.width || 320) * baseScale * nextZoom - 320) / 2);
    const maxY = Math.max(0, ((profilePhotoDraft?.height || 320) * baseScale * nextZoom - 320) / 2);
    setProfilePhotoZoom(nextZoom);
    setProfilePhotoOffset((current) => ({
      x: Math.max(-maxX, Math.min(maxX, current.x)),
      y: Math.max(-maxY, Math.min(maxY, current.y))
    }));
  }

  function nudgeProfilePhoto(dx, dy) {
    const baseScale = Math.max(320 / (profilePhotoDraft?.width || 320), 320 / (profilePhotoDraft?.height || 320));
    const maxX = Math.max(0, ((profilePhotoDraft?.width || 320) * baseScale * profilePhotoZoom - 320) / 2);
    const maxY = Math.max(0, ((profilePhotoDraft?.height || 320) * baseScale * profilePhotoZoom - 320) / 2);
    setProfilePhotoOffset((current) => ({
      x: Math.max(-maxX, Math.min(maxX, current.x + dx)),
      y: Math.max(-maxY, Math.min(maxY, current.y + dy))
    }));
  }

  async function saveEditedProfilePhoto() {
    if (!profilePhotoDraft?.file || !user?.id) return;
    setProfilePhotoSaving(true);
    setError('');
    setSuccess('');
    try {
      const image = new Image();
      image.src = profilePhotoDraft.previewUrl;
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('Could not read this image. Please choose another photo.'));
      });
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 640;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Photo editor is not available in this browser.');
      const filters = {
        none: 'none', warm: 'sepia(0.22) saturate(1.2)', cool: 'saturate(0.85) hue-rotate(12deg)',
        mono: 'grayscale(1)', vintage: 'sepia(0.45) contrast(1.08)', bright: 'brightness(1.15) saturate(1.08)',
        soft: 'brightness(1.06) contrast(0.9) saturate(0.9)'
      };
      context.filter = filters[profilePhotoFilter] || 'none';
      const baseScale = Math.max(640 / image.width, 640 / image.height);
      const scale = baseScale * profilePhotoZoom;
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (640 - width) / 2 + profilePhotoOffset.x * 2, (640 - height) / 2 + profilePhotoOffset.y * 2, width, height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (!blob) throw new Error('Could not prepare the edited photo. Please try again.');
      const filePath = `${user.id}/${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, blob, {
        cacheControl: '3600', upsert: true, contentType: 'image/jpeg'
      });
      if (uploadError) {
        if (uploadError.message?.toLowerCase().includes('bucket')) throw new Error('Storage bucket "avatars" is missing.');
        if (uploadError.message?.toLowerCase().includes('row-level security') || uploadError.message?.toLowerCase().includes('permission')) throw new Error('Photo upload permission denied. Check the avatars Storage policies.');
        throw uploadError;
      }
      const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const { error: updateError } = await supabase.from('profiles').update({ avatar_url: publicData.publicUrl, updated_at: new Date().toISOString() }).eq('id', user.id);
      if (updateError) throw updateError;
      await loadProfile();
      closeProfilePhotoEditor();
      setSuccess('Profile photo updated with your selected crop and filter.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setProfilePhotoSaving(false);
    }
  }

  /* ==========================================
     ADMIN DASHBOARD DATA
  ========================================== */


  async function loadAdminTasks() {
    if (!isAdmin) return;
    await loadAdminStaff();
    const { data, error: taskError } = await supabase.from('timemate_admin_tasks').select('*').order('created_at', { ascending: false });
    if (taskError) throw taskError;
    setAdminTasks(data || []);
  }
  async function performStaffSectionAction(row, action) {
    if (!isStaff || !row?.id) return;
    const rpcBySection = {
      users: 'timemate_staff_set_user_active',
      companions: 'timemate_staff_update_companion_status',
      bookings: 'timemate_staff_update_booking_status',
      support: 'timemate_staff_reply_support',
      safety: 'timemate_staff_update_safety_report'
    };
    const required = { users:'users.manage',companions:'companions.manage',bookings:'bookings.manage',support:'support.manage',safety:'safety.manage',countries:'countries.manage',activities:'activities.manage',settings:'settings.manage' }[staffSection];
    if (!required || !staffPermissions.includes(required)) { setError('Manage permission is not assigned for this section.'); return; }
    try {
      let args = {};
      if (staffSection==='users') args={p_user_id:row.id,p_is_active:row.is_active===false};
      if (staffSection==='companions') {
        const next = action || (row.status==='pending'?'approved':row.status==='approved'?'suspended':'approved');
        if (!['approved','rejected','suspended'].includes(next)) return;
        args={p_companion_id:row.id,p_status:next};
      }
      if (staffSection==='bookings') {
        if (!['confirmed','rejected','cancelled','completed'].includes(action)) return;
        args={p_booking_id:row.id,p_status:action};
      }
      if (staffSection==='support') {
        const reply=window.prompt('Write a reply to this support ticket:');
        if (reply===null) return;
        args={p_ticket_id:row.id,p_reply:reply,p_status:action || 'in_progress'};
      }
      if (staffSection==='safety') {
        const note=window.prompt('Add an investigation note:');
        if (note===null) return;
        args={p_report_id:row.id,p_status:action || 'investigating',p_note:note};
      }
      if (['countries','activities','settings'].includes(staffSection)) {
        const required = staffSection==='countries'?'countries.manage':staffSection==='activities'?'activities.manage':'settings.manage';
        if (!staffPermissions.includes(required)) throw new Error('Manage permission is not assigned for this section.');
        const editableKeys = ['site_name','support_email','maintenance_mode','allow_new_signups','public_feed_enabled','allow_companion_applications','require_companion_verification','default_country','default_currency'];
        const key = staffSection==='countries' ? 'enabled_countries' : staffSection==='activities' ? 'activity_categories' : window.prompt('Setting key (' + editableKeys.join(', ') + '):');
        if (!key) return;
        if (staffSection==='settings' && !editableKeys.includes(key.trim())) throw new Error('This setting is not available for Staff editing.');
        const normalizedKey = key.trim();
        const promptLabel = normalizedKey==='enabled_countries' ? 'Enter ISO country codes separated by commas (example: IN, US, GB, AE).' : normalizedKey==='activity_categories' ? 'Enter activity names separated by commas (maximum 40).' : 'Enter the new value for ' + normalizedKey + '. Boolean settings require true or false.';
        const raw = window.prompt(promptLabel);
        if (raw===null) return;
        let value;
        if (normalizedKey==='enabled_countries') {
          const codes = [...new Set(raw.split(',').map(item=>item.trim().toUpperCase()).filter(Boolean))];
          const invalid = codes.filter(code=>!COUNTRY_BY_CODE[code]);
          if (!codes.length || invalid.length) throw new Error(invalid.length ? 'Unknown country code(s): ' + invalid.join(', ') : 'At least one country must remain enabled.');
          value = codes;
        } else if (normalizedKey==='activity_categories') {
          value = [...new Set(raw.split(',').map(item=>item.trim()).filter(Boolean))];
          if (!value.length || value.length>40 || value.some(item=>item.length>80)) throw new Error('Enter 1–40 activity names, each no longer than 80 characters.');
        } else if (['maintenance_mode','allow_new_signups','public_feed_enabled','allow_companion_applications','require_companion_verification'].includes(normalizedKey)) {
          if (!['true','false'].includes(raw.trim().toLowerCase())) throw new Error('Enter true or false for this setting.');
          value = raw.trim().toLowerCase()==='true';
        } else {
          value = raw.trim();
          if (!value) throw new Error('This setting cannot be empty.');
          if (normalizedKey==='default_country' && !COUNTRY_BY_CODE[value.toUpperCase()]) throw new Error('Enter a valid two-letter country code.');
          if (normalizedKey==='default_currency' && !/^[A-Z]{3}$/i.test(value)) throw new Error('Enter a valid three-letter currency code.');
          if (normalizedKey==='support_email' && !isValidEmail(value)) throw new Error('Enter a valid support email address.');
        }
        const {error: settingError}=await supabase.rpc('timemate_staff_update_platform_setting',{p_key:normalizedKey,p_value:value});
        if(settingError) throw settingError;
      } else {
        const {error: actionError}=await supabase.rpc(rpcBySection[staffSection],args);
        if(actionError) throw actionError;
      }
      setSuccess('Authorized action completed.');
      await loadStaffSection(staffSection);
    } catch(err) { setError(getErrorMessage(err)); }
  }

  async function loadStaffSection(section) {
    if (!isStaff || !section) return;
    const sectionPermissions = {
      users: ['users.view','users.manage'], companions: ['companions.view','companions.manage'],
      bookings: ['bookings.view','bookings.manage'], chats: ['chats.view','chats.manage'],
      finance: ['finance.view','finance.manage'], payouts: ['payouts.view','payouts.manage'],
      countries: ['countries.view','countries.manage'], activities: ['activities.view','activities.manage'],
      safety: ['safety.view','safety.manage'], support: ['support.view','support.manage'],
      settings: ['settings.view','settings.manage'], reports: ['reports.view'],
      analytics: ['analytics.view'], activity: ['activity.view'], overview: ['overview.view'],
      work: ['work.view','work.manage']
    };
    const allowed = sectionPermissions[section] || [];
    if (!allowed.some(key => staffPermissions.includes(key))) { setError('You do not have access to this section.'); return; }
    const tables = {
      overview: ['profiles','id,full_name,city,created_at,is_active'],
      analytics: ['bookings','id,status,total_amount,start_time,end_time,created_at'],
      activity: ['profiles','id,full_name,city,created_at,is_active'],
      users: ['profiles','id,full_name,city,created_at,is_active'],
      companions: ['companion_profiles','id,user_id,city,status,created_at'],
      bookings: ['bookings','id,status,total_amount,start_time,end_time,created_at'],
      chats: ['conversations','id,participant_a,participant_b,created_at'],
      finance: ['timemate_booking_financials','id,payment_status,gross_paise,commission_paise,companion_net_paise,paid_at'],
      payouts: ['timemate_wallet_payout_requests','id,companion_user_id,amount_paise,status,created_at'],
      safety: ['timemate_safety_reports','id,reporter_id,category,status,priority,created_at'],
      reports: ['timemate_safety_reports','id,reporter_id,reported_user_id,category,status,priority,created_at'],
      support: ['timemate_support_tickets','id,user_id,subject,category,status,priority,created_at'],
      countries: ['timemate_platform_settings','id,settings,updated_at'],
      settings: ['timemate_platform_settings','id,settings,updated_at'],
      activities: ['timemate_platform_settings','id,settings,updated_at'],
      work: ['timemate_admin_tasks','id,title,department,priority,status,progress_percent,due_at']
    };
    const spec = tables[section];
    if (!spec) { setStaffSectionData([]); return; }
    setStaffSectionLoading(true); setError('');
    try {
      if (['overview','activity','users'].includes(section)) {
        const { data, error: queryError } = await supabase.rpc('timemate_staff_list_users');
        if (queryError) throw queryError;
        setStaffSectionData(data || []);
      } else if (section === 'payouts') {
        const { data, error: queryError } = await supabase.rpc('timemate_staff_list_payouts');
        if (queryError) throw queryError;
        setStaffSectionData(data || []);
      } else if (['countries','activities','settings'].includes(section)) {
        const { data, error: queryError } = await supabase.rpc('timemate_staff_get_platform_settings', { p_section: section });
        if (queryError) throw queryError;
        setStaffSectionData([{ id: 1, settings: data || {} }]);
      } else {
        const { data, error: queryError } = await supabase.from(spec[0]).select(spec[1]).limit(50);
        if (queryError) throw queryError;
        setStaffSectionData(data || []);
      }
    } catch (err) { setError(getErrorMessage(err)); setStaffSectionData([]); }
    finally { setStaffSectionLoading(false); }
  }

  async function loadMyAdminTasks() {
    if (!user?.id || !isStaff || !(staffPermissions.includes('work.view') || staffPermissions.includes('work.manage'))) return;
    const { data, error: taskError } = await supabase.from('timemate_admin_tasks').select('*').order('due_at', { ascending: true });
    if (taskError) throw taskError;
    setMyAdminTasks(data || []);
  }
  async function createAdminTask(event) {
    event.preventDefault();
    if (!isAdmin || !taskDraft.assignedTo) return;
    setTaskSaving(true); setError(''); setSuccess('');
    try {
      const { error: assignError } = await supabase.rpc('timemate_assign_admin_task', {
        p_title: taskDraft.title, p_description: taskDraft.description, p_department: taskDraft.department,
        p_priority: taskDraft.priority, p_assigned_to: taskDraft.assignedTo,
        p_due_at: taskDraft.dueAt ? new Date(taskDraft.dueAt).toISOString() : null
      });
      if (assignError) throw assignError;
      setTaskDraft({ title: '', description: '', department: 'General', priority: 'normal', assignedTo: '', dueAt: '' });
      await loadAdminTasks(); setSuccess('Task assigned successfully.');
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setTaskSaving(false); }
  }
  async function updateMyAdminTask(task, status) {
    if (!isStaff || !task || !['in_progress','blocked','completed'].includes(status)) return;
    const progress = status === 'completed' ? 100 : status === 'in_progress' ? Math.max(10, task.progress_percent || 0) : (task.progress_percent || 0);
    const { error: updateError } = await supabase.from('timemate_admin_tasks').update({
      status, progress_percent: progress, updated_at: new Date().toISOString(),
      ...(status === 'in_progress' && !task.started_at ? { started_at: new Date().toISOString() } : {}),
      ...(status === 'completed' ? { completed_at: new Date().toISOString() } : {})
    }).eq('id', task.id);
    if (updateError) { setError(getErrorMessage(updateError)); return; }
    await loadMyAdminTasks(); setSuccess('Task progress updated.');
  }
  async function loadAdminStaff() {
    if (!isAdmin) return;
    const [{ data: staffRows, error: staffError }, { data: permissionRows, error: permissionError }] = await Promise.all([
      supabase.from('timemate_admin_staff').select('*').order('created_at', { ascending: false }),
      supabase.from('timemate_admin_staff_permissions').select('*')
    ]);
    if (staffError) throw staffError;
    if (permissionError) throw permissionError;
    const profileMap = new Map(adminUsers.map(item => [item.id, item]));
    setAdminStaff((staffRows || []).map(item => ({
      ...item,
      profile: profileMap.get(item.user_id) || null,
      permissions: (permissionRows || []).filter(permission => permission.user_id === item.user_id).map(permission => permission.permission_key)
    })));
  }

  async function saveStaffPermissions(event) {
    event.preventDefault();
    if (!isAdmin || !staffDraft.userId) return;
    setStaffSaving(true);
    setError('');
    setSuccess('');
    try {
      const { error: saveError } = await supabase.rpc('timemate_set_staff_permissions', {
        p_user_id: staffDraft.userId,
        p_display_role: staffDraft.displayRole,
        p_department: staffDraft.department,
        p_permissions: staffDraft.permissions
      });
      if (saveError) throw saveError;
      await loadAdminStaff();
      setSuccess('Staff access and section permissions saved.');
      setStaffDraft({ userId: '', displayRole: 'Support Executive', department: 'Customer Support', permissions: [] });
      setStaffEditorOpen(false);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setStaffSaving(false);
    }
  }

  async function setStaffActive(userId, isActive) {
    try {
      const { error: updateError } = await supabase.rpc('timemate_set_staff_active', { p_user_id: userId, p_is_active: isActive });
      if (updateError) throw updateError;
      await loadAdminStaff();
      setSuccess(isActive ? 'Staff access enabled.' : 'Staff access paused.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function loadAdminData() {
    if (!isAdmin && !(await checkAdminAccess())) {
      setError('Admin access denied.');
      return;
    }

    setDataLoading(true);
    setError('');

    try {
      const [
        usersResult,
        applicationsResult,
        bookingsResult,
        verificationsResult,
        supportTicketsResult,
        safetyReportsResult,
        payoutsResult,
        financialsResult,
        commissionResult
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('companion_profiles')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('bookings')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('companion_verification_submissions')
          .select('*')
          .order('submitted_at', { ascending: false }),

        supabase
          .from('timemate_support_tickets')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('timemate_safety_reports')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('timemate_wallet_payout_requests')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('timemate_booking_financials').select('*').order('paid_at', { ascending: false }),
        supabase.from('timemate_commission_settings').select('commission_bps').eq('id', 1).single()
      ]);

      if (usersResult.error) throw usersResult.error;
      if (applicationsResult.error) throw applicationsResult.error;
      if (bookingsResult.error) throw bookingsResult.error;
      if (verificationsResult.error) throw verificationsResult.error;
      if (supportTicketsResult.error) throw supportTicketsResult.error;
      if (safetyReportsResult.error) throw safetyReportsResult.error;
      if (payoutsResult.error) throw payoutsResult.error;
      if (financialsResult.error) throw financialsResult.error;
      if (commissionResult.error) throw commissionResult.error;

      setAdminUsers(usersResult.data || []);
      setAdminApplications(applicationsResult.data || []);
      setAdminBookings(bookingsResult.data || []);
      setAdminVerifications(verificationsResult.data || []);
      setAdminSupportTickets(supportTicketsResult.data || []);
      setAdminSafetyReports(safetyReportsResult.data || []);
      setAdminPayoutRequests((payoutsResult.data || []).map((item) => ({ ...item, user_id: item.companion_user_id, amount: Number(item.amount_paise) / 100, payout_destination: item.destination_type.toUpperCase() + ' · ' + item.destination_token, admin_note: item.owner_note, payment_reference: item.transfer_reference })));
      setAdminFinancials(financialsResult.data || []);
      setCommissionBps(Number(commissionResult.data?.commission_bps ?? 1500));
      setCommissionDraft(String((Number(commissionResult.data?.commission_bps ?? 1500) / 100)));
    } catch (err) {
      setError(
        'Admin data could not be loaded. Check Admin database permissions. ' +
        getErrorMessage(err)
      );
    } finally {
      setDataLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin && activeTab === 'admin') {
      loadAdminData();
    }
  }, [isAdmin, activeTab]);

  /* ==========================================
     ADMIN APPLICATION REVIEW
  ========================================== */

  async function updateApplicationStatus(applicationId, status) {
    if (!isAdmin) {
      setError('Only an authorized admin can review applications.');
      return;
    }

    if (!['approved', 'rejected', 'suspended'].includes(status)) {
      setError('Invalid application status.');
      return;
    }

    if (status === 'approved' && platformSettings.require_companion_verification) {
      const application = adminApplications.find((item) => item.id === applicationId);
      if (application?.verification_status !== 'verified') {
        setError('Approve the latest identity verification before approving this companion. You can change this rule in Platform Settings.');
        return;
      }
    }

    if (status === 'rejected' || status === 'suspended') {
      const confirmed = window.confirm(
        status === 'suspended'
          ? 'Suspend this companion? Their profile will be removed from public discovery.'
          : 'Reject this companion application?'
      );
      if (!confirmed) return;
    }

    try {
      const { data: updatedRows, error: updateError } = await supabase
        .from('companion_profiles')
        .update({ status })
        .eq('id', applicationId)
        .select('id,status');

      if (updateError) throw updateError;
      if (!updatedRows?.length) {
        throw new Error('No application was updated. Check that this account is listed in timemate_admins and the admin UPDATE policy is installed.');
      }

      await loadAdminData();
      await loadCompanions();

      setSuccess(`Application ${status} successfully.`);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function reviewCompanionVerification(submission, status) {
    if (!isAdmin) {
      setError('Only an authorized Owner can review verification documents.');
      return;
    }
    if (!submission?.id || !['approved', 'rejected'].includes(status)) return;
    setError('');
    setSuccess('');
    try {
      const reviewedAt = new Date().toISOString();
      const confirmed = status === 'rejected'
        ? window.confirm('Reject this identity verification submission? The companion will need to submit a new document.')
        : true;
      if (!confirmed) return;

      const { data: reviewedSubmission, error: submissionError } = await supabase
        .from('companion_verification_submissions')
        .update({
          status,
          reviewed_at: reviewedAt,
          reviewed_by: user.id
        })
        .eq('id', submission.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();
      if (submissionError) throw submissionError;
      if (!reviewedSubmission?.id) {
        throw new Error('This verification was already reviewed or is no longer available. Refresh the Owner dashboard.');
      }

      const { data: updatedProfile, error: profileError } = await supabase
        .from('companion_profiles')
        .update({
          verification_status: status === 'approved' ? 'verified' : 'rejected',
          verification_submitted_at: submission.submitted_at,
          verified_at: status === 'approved' ? reviewedAt : null,
          verified_by: status === 'approved' ? user.id : null,
          updated_at: reviewedAt
        })
        .eq('id', submission.companion_id)
        .select('id')
        .maybeSingle();
      if (profileError) throw profileError;
      if (!updatedProfile?.id) {
        throw new Error('Verification was reviewed, but the companion profile could not be updated. Please contact support before approving the application.');
      }

      await loadAdminData();
      await loadMyApplication();
      setSuccess(`Companion identity verification ${status}.`);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function openVerificationDocument(filePath) {
    if (!isAdmin || !filePath) return;
    try {
      const { data, error: signedUrlError } = await supabase.storage
        .from('timemate-companion-verification')
        .createSignedUrl(filePath, 60);
      if (signedUrlError) throw signedUrlError;
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function loadMySupportTickets() {
    if (!user?.id) return;
    const { data, error: ticketError } = await supabase
      .from('timemate_support_tickets')
      .select('id,subject,category,message,status,priority,admin_reply,created_at,updated_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    if (ticketError) {
      setError(getErrorMessage(ticketError));
      return;
    }
    setMySupportTickets(data || []);
  }

  async function loadMyPayoutRequests() {
    if (!user?.id) return;
    const { data, error: payoutError } = await supabase
      .from('timemate_wallet_payout_requests')
      .select('id,amount_paise,destination_type,destination_token,status,owner_note,transfer_reference,created_at,processed_at')
      .eq('companion_user_id', user.id)
      .order('created_at', { ascending: false });
    if (payoutError) { setError(getErrorMessage(payoutError)); return; }
    setMyPayoutRequests((data || []).map((item) => ({ ...item, amount: Number(item.amount_paise) / 100, payout_destination: item.destination_type.toUpperCase() + ' · ' + item.destination_token, admin_note: item.owner_note, payment_reference: item.transfer_reference })));
  }

  async function loadWalletData() {
    if (!user?.id) return;
    const { data, error: walletError } = await supabase.from('timemate_wallet_ledger')
      .select('id,entry_type,amount_paise,currency,reference,created_at')
      .eq('user_id', user.id).order('created_at', { ascending: false });
    if (walletError) { setError(getErrorMessage(walletError)); return; }
    setWalletLedger(data || []);
    setWalletBalancePaise((data || []).filter((row) => ['booking_earning','payout_hold','payout_release'].includes(row.entry_type)).reduce((sum, row) => sum + Number(row.amount_paise || 0), 0));
    setWalletPendingPaise((data || []).filter((row) => row.entry_type === 'booking_pending').reduce((sum, row) => sum + Number(row.amount_paise || 0), 0));
  }

  async function loadMyPaymentRecords() {
    if (!user?.id) return;
    const { data, error: recordsError } = await supabase
      .from('timemate_booking_financials')
      .select('booking_id,customer_id,companion_user_id,gross_paise,commission_bps,commission_paise,companion_net_paise,currency,payment_status,paid_at,razorpay_payment_id')
      .or(`customer_id.eq.${user.id},companion_user_id.eq.${user.id}`)
      .order('paid_at', { ascending: false });
    if (recordsError) { setError(getErrorMessage(recordsError)); return; }
    setMyPaymentRecords(data || []);
  }

  useEffect(() => {
    if (activeTab === 'settings' && user?.id) {
      loadMySupportTickets();
      loadMySafetyReports();
    }
    if (activeTab === 'payouts' && user?.id) {
      loadMyPaymentRecords();
      if (companionProfile?.id) { loadMyPayoutRequests(); loadWalletData(); }
    }
  }, [activeTab, user?.id, companionProfile?.id]);

  async function submitSupportTicket(event) {
    event.preventDefault();
    if (!user?.id) return;
    const subject = supportForm.subject.trim();
    const message = supportForm.message.trim();
    if (subject.length < 3 || message.length < 10) {
      setError('Please enter a subject (at least 3 characters) and message (at least 10 characters).');
      return;
    }
    setError('');
    setSuccess('');
    setSupportSubmitting(true);
    try {
      const { error: submitError } = await supabase.from('timemate_support_tickets').insert({
        user_id: user.id,
        subject,
        category: supportForm.category,
        message
      });
      if (submitError) throw submitError;
      setSupportForm({ subject: '', category: 'general', message: '' });
      await loadMySupportTickets();
      setSuccess('Your support ticket has been submitted. You can track its status below.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSupportSubmitting(false);
    }
  }

  async function loadMySafetyReports() {
    if (!user?.id) return;
    const { data, error: reportError } = await supabase
      .from('timemate_safety_reports')
      .select('id,companion_id,category,description,status,priority,admin_note,created_at,updated_at')
      .eq('reporter_id', user.id)
      .order('created_at', { ascending: false });
    if (reportError) { setError(getErrorMessage(reportError)); return; }
    setMySafetyReports(data || []);
  }

  async function submitSafetyReport(event) {
    event.preventDefault();
    if (!user?.id || !safetyForm.companionId) {
      setError('Please select the companion you want to report.');
      return;
    }
    const description = safetyForm.description.trim();
    if (description.length < 10) {
      setError('Please describe the safety concern in at least 10 characters.');
      return;
    }
    const target = companions.find(item => item.id === safetyForm.companionId);
    if (!target?.user_id || target.user_id === user.id) {
      setError('The selected report target is not valid.');
      return;
    }
    setError(''); setSuccess(''); setSafetySubmitting(true);
    try {
      const { error: insertError } = await supabase.from('timemate_safety_reports').insert({
        reporter_id: user.id,
        reported_user_id: target.user_id,
        companion_id: target.id,
        category: safetyForm.category,
        description
      });
      if (insertError) throw insertError;
      setSafetyForm({ companionId: '', category: 'unsafe_behavior', description: '' });
      await loadMySafetyReports();
      setSuccess('Safety report submitted. The TimeMate Owner team will review it.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSafetySubmitting(false);
    }
  }

  async function submitPayoutRequest(event) {
    event.preventDefault();
    if (!user?.id || !companionProfile?.id) { setError('An active companion profile is required to request a payout.'); return; }
    const amount = Number(payoutForm.amount);
    const destination = payoutForm.payoutDestination.trim();
    if (!Number.isFinite(amount) || amount <= 0) { setError('Enter a valid payout amount greater than zero.'); return; }
    if (!/^[A-Za-z0-9._-]{2,}@[A-Za-z0-9.-]{2,}$/.test(destination)) { setError('Enter a valid UPI ID, for example name@upi. Bank payouts will be enabled after RazorpayX setup.'); return; }
    setError(''); setSuccess(''); setPayoutSubmitting(true);
    try {
      const { error: requestError } = await supabase.rpc('timemate_request_wallet_payout', {
        p_amount_paise: Math.round(amount * 100),
        p_destination_type: 'upi',
        p_destination_token: destination
      });
      if (requestError) throw requestError;
      setPayoutForm({ amount: '', payoutDestination: '' });
      await Promise.all([loadMyPayoutRequests(), loadWalletData()]);
      setSuccess('Payout request submitted against your available wallet balance. The Owner will review it.');
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setPayoutSubmitting(false); }
  }

  async function updatePayoutRequest(requestId, updates) {
    if (!isAdmin) { setError('Only an authorized Owner can manage payouts.'); return; }
    const paymentReference = String(updates.payment_reference || '').trim();
    if (updates.status === 'paid' && !paymentReference) { setError('Enter the external payment reference before marking this request as paid.'); return; }
    const action = updates.status === 'approved' ? 'approve' : updates.status === 'rejected' ? 'reject' : updates.status === 'paid' ? 'paid' : null;
    if (!action) { setError('Unsupported payout action.'); return; }
    setError(''); setSuccess('');
    try {
      const { error: updateError } = await supabase.rpc('timemate_owner_process_wallet_payout', {
        p_request_id: requestId, p_action: action,
        p_transfer_reference: paymentReference || null,
        p_owner_note: String(updates.admin_note || '').trim() || null
      });
      if (updateError) throw updateError;
      await loadAdminData();
      setSuccess(action === 'paid' ? 'Payout marked paid. The reserved wallet funds were not deducted twice.' : 'Payout request updated.');
    } catch (err) { setError(getErrorMessage(err)); }
  }

  async function updateSafetyReport(reportId, updates) {
    if (!isAdmin) { setError('Only an authorized Owner can manage safety reports.'); return; }
    setError(''); setSuccess('');
    try {
      const payload = { ...updates, updated_at: new Date().toISOString(), reviewed_by: user.id, reviewed_at: new Date().toISOString() };
      const { error: updateError } = await supabase.from('timemate_safety_reports').update(payload).eq('id', reportId);
      if (updateError) throw updateError;
      const { data, error: refreshError } = await supabase.from('timemate_safety_reports').select('*').order('created_at', { ascending: false });
      if (refreshError) throw refreshError;
      setAdminSafetyReports(data || []);
      setSuccess('Safety report updated successfully.');
    } catch (err) { setError(getErrorMessage(err)); }
  }

  async function updateSupportTicket(ticketId, updates) {
    if (!isAdmin) {
      setError('Only an authorized Owner can manage support tickets.');
      return;
    }
    setError('');
    setSuccess('');
    try {
      const payload = { ...updates, updated_at: new Date().toISOString() };
      if (Object.prototype.hasOwnProperty.call(updates, 'admin_reply')) {
        payload.replied_at = new Date().toISOString();
      }
      const { error: updateError } = await supabase
        .from('timemate_support_tickets')
        .update(payload)
        .eq('id', ticketId);
      if (updateError) throw updateError;
      const { data, error: refreshError } = await supabase
        .from('timemate_support_tickets')
        .select('*')
        .order('created_at', { ascending: false });
      if (refreshError) throw refreshError;
      setAdminSupportTickets(data || []);
      setSuccess('Support ticket updated successfully.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function setAdminUserStatus(targetUser, enabled) {
    if (!isAdmin) { setError('Only an authorized Owner can change account status.'); return; }
    if (!targetUser?.id || targetUser.id === user?.id) {
      setError('You cannot change the status of the Owner account currently in use.');
      return;
    }
    const actionLabel = enabled ? 're-enable' : 'disable';
    if (!window.confirm('Are you sure you want to ' + actionLabel + ' this user account?')) return;
    setError(''); setSuccess('');
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('timemate-owner-delete', {
        body: { action: 'set_user_status', recordId: targetUser.id, enabled }
      });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      await loadAdminData();
      setSelectedAdminUser(null);
      setSuccess(data?.message || 'User account status updated.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function deleteAdminRecord(action, recordId, displayLabel) {
    if (!isAdmin) { setError('Only an authorized Owner can delete records.'); return; }
    if (action === 'delete_user' && recordId === user?.id) { setError('You cannot delete the account you are currently using as Owner.'); return; }
    if (!window.confirm('Permanently delete this ' + displayLabel + '? This action cannot be undone.')) return;
    setError(''); setSuccess('');
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('timemate-owner-delete', { body: { action, recordId } });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      await loadAdminData(); await loadCompanions();
      setSuccess(data?.message || (displayLabel + ' deleted successfully.'));
    } catch (err) {
      let message = getErrorMessage(err);
      // Supabase FunctionsHttpError keeps the Edge Function response in context.
      // Read its JSON body so the Owner sees the actual server-side reason.
      try {
        if (err?.context && typeof err.context.json === 'function') {
          const payload = await err.context.json();
          if (payload?.error) message = payload.error;
          else if (payload?.message) message = payload.message;
        }
      } catch {
        // Keep the original error when the response body is unavailable.
      }
      setError(message);
    }
  }

  /* ==========================================
     REALTIME NOTIFICATIONS
  ========================================== */

    /* ==========================================
     AUTH SCREEN
  ========================================== */

  if (loading) {
    return <LoadingScreen />;
  }

  if (!session || !user || authMode === 'reset') {
    return (
      <div
        className={`tm-page tm-auth-page tm-theme-${personalDisplay.theme} tm-font-${personalDisplay.fontSize}`}
        style={{ '--tm-display-accent': personalDisplay.accent }}
      >

        <header className="tm-header tm-luxury-header tm-glass-header">
          <div className="tm-brand">
            <div className="tm-logo"><img src="/icons/icon-192.svg" alt="TimeMate logo" /></div>
            <span>{platformSettings.site_name || 'TimeMate'}</span>
          </div>
        </header>

        {authMode === 'login' && (
          <>
            <nav className="tm-front-discovery" aria-label="Explore TimeMate">
              <button type="button" className={activePublicInfo === 'about' ? 'active' : ''} aria-expanded={activePublicInfo === 'about'} onClick={() => setActivePublicInfo(activePublicInfo === 'about' ? null : 'about')}><Compass size={20}/><span>About</span></button>
              <button type="button" className={activePublicInfo === 'how' ? 'active' : ''} aria-expanded={activePublicInfo === 'how'} onClick={() => setActivePublicInfo(activePublicInfo === 'how' ? null : 'how')}><CalendarDays size={20}/><span>How it works</span></button>
              <button type="button" className={activePublicInfo === 'community' ? 'active' : ''} aria-expanded={activePublicInfo === 'community'} onClick={() => setActivePublicInfo(activePublicInfo === 'community' ? null : 'community')}><Users size={20}/><span>Community</span></button>
              <button type="button" className={activePublicInfo === 'safety' ? 'active' : ''} aria-expanded={activePublicInfo === 'safety'} onClick={() => setActivePublicInfo(activePublicInfo === 'safety' ? null : 'safety')}><ShieldCheck size={20}/><span>Safety</span></button>
            </nav>
            {activePublicInfo && (
              <section className="tm-front-info-glass" role="region" aria-live="polite">
                <button type="button" className="tm-front-info-close" aria-label="Close information" onClick={() => setActivePublicInfo(null)}><X size={18}/></button>
                {activePublicInfo === 'about' && <><span className="tm-front-info-kicker">TIME · CONNECTION · EXPERIENCE</span><h2>About TimeMate</h2><p>TimeMate helps adults discover companions for shared interests and everyday experiences—from coffee and conversation to city exploration, dining and events.</p></>}
                {activePublicInfo === 'how' && <><span className="tm-front-info-kicker">SIMPLE BY DESIGN</span><h2>How it works</h2><p>Create your profile, discover people and activities, send a connection or booking request, then coordinate your plan through TimeMate chat and bookings.</p></>}
                {activePublicInfo === 'community' && <><span className="tm-front-info-kicker">MEET · SHARE · EXPLORE</span><h2>Community</h2><p>Connect with adults who enjoy similar activities, share updates and discover ideas for your next outing. Keep interactions respectful and genuine.</p></>}
                {activePublicInfo === 'safety' && <><span className="tm-front-info-kicker">YOUR COMFORT MATTERS</span><h2>Safety at TimeMate</h2><p>TimeMate is for adults aged 18 and above. Keep personal boundaries clear, meet thoughtfully in public places and use in-app reporting tools if something feels wrong.</p></>}
              </section>
            )}
          </>
        )}

        <main className="tm-auth-layout tm-glass-auth-layout">
          <section className="tm-auth-hero">
            <span className="tm-eyebrow">
              REAL CONNECTIONS · SHARED EXPERIENCES
            </span>

            <h1>
              Make time for
              <span> meaningful moments.</span>
            </h1>

            <p>
              Discover trusted adult companions for coffee,
              city exploration, activities and social experiences.
            </p>

            <div className="tm-auth-features">
              <div>
                <ShieldCheck size={20} />
                <span>Safety-focused platform</span>
              </div>

              <div>
                <Users size={20} />
                <span>Community of adults 18+</span>
              </div>

              <div>
                <CalendarDays size={20} />
                <span>Simple booking experience</span>
              </div>
            </div>
          </section>

          <section className="tm-auth-card">
            <div className="tm-auth-heading">
              <div className="tm-logo tm-logo-large"><img src="/icons/icon-192.svg" alt="TimeMate logo" /></div>

              <h2>
                {authMode === 'login'
                  ? 'Welcome back'
                  : authMode === 'signup'
                    ? 'Create your account'
                    : authMode === 'forgot'
                      ? 'Reset your password'
                      : 'Choose a new password'}
              </h2>

              <p>
                {authMode === 'login'
                  ? 'Sign in with your Username and password.'
                  : authMode === 'signup'
                    ? 'Join TimeMate and discover new experiences.'
                    : authMode === 'forgot'
                      ? 'Enter your email and we will send a secure reset link.'
                      : 'Create a strong password you have not used before.'}
              </p>
            </div>

            {error && (
              <div className="tm-alert tm-alert-error">
                {error}
              </div>
            )}

            {success && (
              <div className="tm-alert tm-alert-success">
                {success}
              </div>
            )}

            <form onSubmit={handleAuth} className="tm-form">
              {authMode === 'signup' && (
                <>
                  <label>Full Name</label>
                  <input className="tm-input" type="text" autoComplete="name" maxLength={100} placeholder="Enter your full name" value={authForm.fullName} onChange={(e) => setAuthForm({ ...authForm, fullName: e.target.value })} required />
                  <label>Username</label>
                  <input className="tm-input" type="text" autoComplete="username" minLength={3} maxLength={30} placeholder="Create your Username" value={authForm.loginId} onChange={(e) => setAuthForm({ ...authForm, loginId: e.target.value.toLowerCase().replace(/\s/g, '') })} required />
                  <small className="tm-form-hint">3–30 characters. Letters, numbers, dot, underscore or hyphen.</small>
                  <label>Date of Birth (18+ only)</label>
                  <input className="tm-input" type="date" max={new Date().toISOString().slice(0,10)} value={authForm.dateOfBirth} onChange={(e) => setAuthForm({ ...authForm, dateOfBirth: e.target.value })} required />
                  <label>Gender</label>
                  <select className="tm-input" value={authForm.gender} onChange={(e) => setAuthForm({ ...authForm, gender: e.target.value })}>
                    <option value="">Select your gender</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option><option value="Prefer not to say">Prefer not to say</option>
                  </select>
                  <label>Country</label>
                  {countryOptions(authForm.countryCode, (e) => { const countryCode = e.target.value; setAuthForm((current) => ({ ...current, countryCode, timezone: countryTimezone(countryCode) || '' })); })}
                  <label>Time Zone</label>
                  <select className="tm-input" value={authForm.timezone || ''} onChange={(e) => setAuthForm({ ...authForm, timezone: e.target.value })} required>
                    <option value="">Select your city time zone</option>
                    {(COUNTRY_BY_CODE[authForm.countryCode]?.timezones || []).map((zone) => <option key={zone} value={zone}>{zone}</option>)}
                  </select>
                  <label>State / Region</label>
                  <input className="tm-input" type="text" maxLength={100} placeholder="State / Province / Region" value={authForm.region} onChange={(e) => setAuthForm({ ...authForm, region: e.target.value })} />
                  <label>City</label>
                  <input className="tm-input" type="text" maxLength={100} placeholder="Enter your city" value={authForm.city} onChange={(e) => setAuthForm({ ...authForm, city: e.target.value })} />
                  <label>Account Type</label>
                  <select className="tm-input" value={authForm.accountMode} onChange={(e) => setAuthForm({ ...authForm, accountMode: e.target.value })} required>
                    <option value="customer">Customer — Find and book companions</option><option value="companion">Companion — Offer your time and services</option><option value="both">Both — Use both experiences</option>
                  </select>
                  <small className="tm-form-hint">You can change this choice later. Companion features remain subject to verification and approval.</small>
                </>
              )}
              {authMode === 'login' && (
                <>
                  <div className="tm-auth-method-tabs" role="group" aria-label="Login method">
                    <button type="button" className={authLoginType === 'username' ? 'active' : ''} onClick={() => { setAuthLoginType('username'); setEmailLoginNeedsUsername(false); setError(''); }}>Username + Password</button>
                    <button type="button" className={authLoginType === 'email' ? 'active' : ''} onClick={() => { setAuthLoginType('email'); setEmailLoginNeedsUsername(false); setError(''); }}>Gmail + Password</button>
                  </div>
                  {authLoginType === 'username' ? (
                    <>
                      <label>Username</label>
                      <input className="tm-input" type="text" autoComplete="username" placeholder="Enter your Username" value={authForm.loginId} onChange={(e) => setAuthForm({ ...authForm, loginId: e.target.value.toLowerCase() })} required />
                    </>
                  ) : (
                    <>
                      <label>Gmail / Email</label>
                      <input className="tm-input" type="email" autoComplete="email" placeholder="Enter your verified Gmail" value={authForm.email} onChange={(e) => { setAuthForm({ ...authForm, email: e.target.value }); setEmailLoginNeedsUsername(false); }} required />
                      {emailLoginNeedsUsername && <>
                        <label>Username</label>
                        <input className="tm-input" type="text" autoComplete="username" placeholder="Enter the account Username" value={authForm.loginId} onChange={(e) => setAuthForm({ ...authForm, loginId: e.target.value.toLowerCase() })} required />
                      </>}
                      <small className="tm-form-hint">Only a Gmail verified on your TimeMate account can be used here.</small>
                    </>
                  )}
                  <label>Password</label>
                  <input className="tm-input" type="password" autoComplete="current-password" minLength={8} placeholder="Enter your password" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} required />
                </>
              )}
              {authMode === 'signup' && (
                <>
                  <label>Password (minimum 8 characters)</label>
                  <input className="tm-input" type="password" autoComplete="new-password" minLength={8} maxLength={128} placeholder="Create your password" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} required />
                  <label>Gmail / Email (optional)</label>
                  <input className="tm-input" type="email" autoComplete="email" placeholder="you@gmail.com (you can add later)" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
                  <small className="tm-form-hint">This email is saved as unverified. It cannot be used for password recovery until verified.</small>
                </>
              )}
              {authMode === 'forgot' && (
                <>
                  <label>Username</label>
                  <input className="tm-input" type="text" autoComplete="username" placeholder="Your TimeMate Username" value={authForm.loginId} onChange={(e) => setAuthForm({ ...authForm, loginId: e.target.value.toLowerCase() })} required />
                  <label>Registered verified Gmail / Email</label>
                  <input className="tm-input" type="email" placeholder="you@gmail.com" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} required />
                  <small className="tm-form-hint">Secure email verification is required before password reset can be enabled.</small>
                </>
              )}
              {authMode === 'reset' && (
                <>
                  <label>New Password</label>
                  <input
                    className="tm-input"
                    type="password"
                    placeholder="Minimum 8 characters"
                    minLength={8}
                    value={authForm.password}
                    onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                    required
                  />
                </>
              )}

              {authMode === 'reset' && (
                <>
                  <label>Confirm New Password</label>
                  <input
                    className="tm-input"
                    type="password"
                    placeholder="Enter the new password again"
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </>
              )}

              <button
                type="submit"
                className="tm-btn tm-btn-primary tm-btn-full"
                disabled={loading}
              >
                {loading
                  ? 'Please wait...'
                  : authMode === 'signup' && authMethod === 'mobile'
                    ? 'Create Mobile Account'
                  : authMode === 'signup' && authMethod === 'email'
                    ? 'Create Email Account'
                    : authMode === 'login' && authMethod === 'email'
                      ? 'Sign In'
                      : authMode === 'login' && authMethod === 'mobile' && mobileLoginMode === 'password'
                      ? 'Login with Password'
                    : authMode === 'login' && authMethod === 'mobile'
                    ? 'Sign In with Mobile'
                    : authMode === 'login' || authMode === 'signup'
                        ? (authMode === 'signup' ? 'Create Account' : 'Sign In')
                        : authMode === 'forgot'
                          ? 'Continue'
                          : 'Update Password'}

                <ChevronRight size={18} />
              </button>
            </form>

            {authMode === 'login' && (
              <div className="tm-auth-switch">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('forgot');
                    setError('');
                    setSuccess('');
                  }}
                >
                  Forgot password?
                </button>
              </div>
            )}

            {authMode !== 'reset' && (platformSettings.allow_new_signups || authMode !== 'login') && (
              <div className="tm-auth-switch">
                {authMode === 'signup'
                  ? 'Already have an account?'
                  : authMode === 'forgot'
                    ? 'Remembered your password?'
                    : "Don't have an account?"}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === 'signup' ? 'login' : authMode === 'forgot' ? 'login' : 'signup');
                    setAuthMethod('login_id');
                    setError('');
                    setSuccess('');
                    setConfirmPassword('');
                    setOtp('');
                    setOtpSent(false);
                  }}
                >
                  {authMode === 'signup' || authMode === 'forgot' ? 'Sign In' : 'Sign Up'}
                </button>
              </div>
            )}

            <p className="tm-auth-legal">
              By continuing, you agree to use TimeMate responsibly.
              TimeMate is intended for adults aged 18 and above.
            </p>
          </section>
        </main>

        <footer className="tm-footer">
          © {new Date().getFullYear()} TimeMate. All rights reserved.
        </footer>
      </div>
    );
  }

  /* ==========================================
     NAVIGATION
  ========================================== */

  const accountMode = profile?.account_mode || user.user_metadata?.account_mode || 'customer';
  const canSwitchExperience = accountMode === 'both';
  const navigation = isAdmin ? [
    { id: 'feed', label: uiText.feed, icon: Home },
    { id: 'explore', label: uiText.explore, icon: Compass },
    { id: 'connections', label: uiText.connections, icon: Users },
    { id: 'bookings', label: uiText.bookings, icon: CalendarDays },
    { id: 'payouts', label: 'Payments & Wallet', icon: Wallet },
    { id: 'chat', label: uiText.chat, icon: MessageCircle },
    ...(platformSettings.allow_companion_applications ? [{ id: 'apply', label: uiText.apply, icon: UserPlus }] : []),
    { id: 'application', label: uiText.application, icon: ShieldCheck },
    { id: 'profile', label: uiText.profile, icon: User },
    { id: 'settings', label: uiText.settings, icon: Settings },
    { id: 'admin', label: 'Admin Dashboard', icon: Settings }
  ] : activeExperienceRole === 'companion' ? [
    { id: 'feed', label: 'My Workspace', icon: Home },
    { id: 'bookings', label: 'Booking Requests', icon: CalendarDays },
    { id: 'chat', label: 'Private Messages', icon: MessageCircle },
    { id: 'payouts', label: 'Earnings & Payments', icon: Wallet },
    { id: 'profile', label: 'My Profile & Reviews', icon: User },
    { id: 'application', label: 'Verification', icon: ShieldCheck },
    { id: 'settings', label: uiText.settings, icon: Settings }
  ] : [
    { id: 'feed', label: 'Home', icon: Home },
    { id: 'explore', label: uiText.explore, icon: Compass },
    { id: 'connections', label: uiText.connections, icon: Users },
    { id: 'bookings', label: 'My Bookings', icon: CalendarDays },
    { id: 'payouts', label: 'Payments & Receipts', icon: Wallet },
    { id: 'chat', label: 'Private Messages', icon: MessageCircle },
    ...(platformSettings.allow_companion_applications ? [{ id: 'apply', label: uiText.apply, icon: UserPlus }] : []),
    { id: 'profile', label: uiText.profile, icon: User },
    { id: 'settings', label: uiText.settings, icon: Settings }
  ];

  if (isStaff && !isAdmin) navigation.push({ id: 'my-work', label: 'My Work', icon: Activity });

  const displayName =
    profile?.full_name ||
    user.user_metadata?.full_name ||
    user.email ||
    'TimeMate Member';

  if (session && user && platformSettings.maintenance_mode && !isAdmin) {
    return (
      <div className="tm-page tm-auth-page tm-maintenance-screen">
        <main className="tm-auth-main">
          <section className="tm-auth-card">
            <div className="tm-logo tm-logo-large">T</div>
            <h1>TimeMate is under maintenance</h1>
            <p>We are making improvements. Please check back soon.</p>
            <button className="tm-btn tm-btn-primary tm-btn-full" onClick={logout}>Sign Out</button>
          </section>
        </main>
      </div>
    );
  }

  /* ==========================================
     MAIN APPLICATION UI
  ========================================== */

  return (
    <div
      className={`tm-page tm-dashboard-page tm-theme-${personalDisplay.theme} tm-font-${personalDisplay.fontSize} tm-density-${personalDisplay.density}`}
      style={{ '--tm-display-accent': personalDisplay.accent }}
      data-display-theme={personalDisplay.theme}
    >

      <header className="tm-header tm-dashboard-header">
        <div className="tm-brand tm-header-brand-account">
          <div className="tm-logo"><img src="/icons/icon-192.svg" alt="TimeMate logo" /></div>
          <span className="tm-brand-name">{platformSettings.site_name || 'TimeMate'}</span>
          <button
            type="button"
            className="tm-header-current-user"
            onClick={() => setActiveTab('profile')}
            title="Open your account profile"
            aria-label={`Open account profile for ${displayName}`}
          >
            <Avatar name={displayName} image={profile?.avatar_url} size="small" />
            <span className="tm-header-current-user-copy">
              <strong>{displayName}</strong>
              <small>{(profile?.account_mode || user.user_metadata?.account_mode || 'customer') === 'companion' ? 'Companion ID' : 'Customer ID'}</small>
            </span>
            <ChevronDown size={14} />
          </button>
        </div>

        <nav className="tm-desktop-nav">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={
                  activeTab === item.id
                    ? 'tm-nav-link active'
                    : 'tm-nav-link'
                }
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={17} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="tm-header-actions">
          <button
            className="tm-header-action-button"
            title="Enable push notifications on this device"
            onClick={enablePushNotifications}
            disabled={pushBusy || pushEnabled}
          >
            <Bell size={17} />
            <span>{pushBusy ? (uiLanguage === 'hi' ? 'चालू हो रहा है…' : 'Enabling…') : pushEnabled ? uiText.pushEnabled : uiText.enablePush}</span>
          </button>

          <button
            className="tm-icon-btn"
            title="Notifications"
            onClick={() => {
              const nextOpen = !showNotifications;
              setShowNotifications(nextOpen);
              if (nextOpen) loadNotifications().catch((notificationError) => setError(getErrorMessage(notificationError)));
            }}
          >
            <Bell size={19} />

            {unreadNotifications > 0 && (
              <span className="tm-notification-dot">
                {unreadNotifications}
              </span>
            )}
          </button>

          <button
            className="tm-header-action-button"
            title="Personal settings"
            aria-label="Personal settings"
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={18} /> <span>Settings</span>
          </button>

          <button
            className="tm-header-action-button"
            title="Logout"
            onClick={logout}
          >
            <LogOut size={18} /> <span>Logout</span>
          </button>

          <TimeMateAIAssistant
            compactTop
            language={uiLanguage}
            user={user}
            onNavigate={setActiveTab}
            onSearch={(query) => setSearchText(query)}
          />

          <button
            type="button"
            className="tm-icon-btn tm-mobile-menu-button"
            title="Open side navigation"
            aria-label="Open side navigation"
            aria-expanded={gesturePanel === 'right'}
            onClick={() => {
              setGesturePanel(gesturePanel === 'right' ? null : 'right');
              setMobileMenuOpen(false);
            }}
          >
            <Menu size={20} />
          </button>
        </div>
      </header>

      {gesturePanel && (
        <div className="tm-gesture-shell" onClick={() => setGesturePanel(null)}>
          <button className="tm-gesture-backdrop" aria-label="Close navigation panel" />
          <aside
            className={`tm-gesture-panel tm-gesture-panel-${gesturePanel}`}
            role="dialog"
            aria-modal="true"
            aria-label="All TimeMate features"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="tm-gesture-panel-head">
              <div className="tm-gesture-brand">
                <span className="tm-gesture-logo">T</span>
                <div><strong>TimeMate</strong><small>All features</small></div>
              </div>
              <button type="button" className="tm-gesture-close" onClick={() => setGesturePanel(null)} aria-label="Close panel"><X size={20}/></button>
            </div>
            <div className="tm-gesture-panel-hint">Explore every section</div>
            <div className="tm-gesture-links">
              {navigation.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={activeTab === item.id ? 'tm-rail-link active tm-drawer-nav-link' : 'tm-rail-link tm-drawer-nav-link'}
                    onClick={() => { setActiveTab(item.id); setGesturePanel(null); }}
                  >
                    <Icon size={19}/>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="tm-gesture-panel-section-title">Account & preferences</div>
            <div className="tm-gesture-account-actions">
              <button type="button" onClick={() => { setGesturePanel(null); setActiveTab('settings'); }}>
                <Settings size={18}/><span>Settings & preferences</span><ChevronRight size={16}/>
              </button>
              <button type="button" disabled={pushBusy || pushEnabled} onClick={() => { setGesturePanel(null); enablePushNotifications(); }}>
                <Bell size={18}/><span>{pushEnabled ? 'Device registered' : 'Enable notifications'}</span><ChevronRight size={16}/>
              </button>
              <button type="button" className="tm-gesture-logout" onClick={() => { setGesturePanel(null); logout(); }}>
                <LogOut size={18}/><span>Log out</span><ChevronRight size={16}/>
              </button>
            </div>
            <div className="tm-gesture-panel-foot">TimeMate · Connect. Explore. Enjoy.</div>
          </aside>
        </div>
      )}

      {mobileMenuOpen && (
        <div className="tm-mobile-menu">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {showNotifications && (
        <div className="tm-notification-panel">
          <div className="tm-panel-heading">
            <h3>Notifications</h3>
            <div className="tm-inline-actions">
              <button className="tm-text-btn" type="button" disabled={pushBusy} onClick={pushEnabled ? sendTestPush : enablePushNotifications}>
                {pushBusy ? 'Please wait…' : pushEnabled ? 'Test push' : 'Enable push'}
              </button>
              <button className="tm-text-btn" type="button" onClick={markAllNotificationsRead}>
                Mark all read
              </button>
            </div>
          </div>

          {notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications"
              description="Your updates will appear here."
            />
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                className="tm-notification-item"
                onClick={() => markNotificationRead(item.id)}
              >
                <span>{item.title || item.message || 'New update'}</span>
                <small>{formatDateTime(item.created_at)}</small>

                {!item.is_read && (
                  <span className="tm-unread-mark" />
                )}
              </button>
            ))
          )}
        </div>
      )}

      <aside className="tm-social-left-rail" aria-label="TimeMate navigation">
        <div className="tm-rail-section-label">MENU</div>
        {[
          { id: 'feed', label: 'Feed', icon: Home },
          { id: 'explore', label: 'Explore', icon: Compass },
          { id: 'connections', label: 'Connections', icon: Users },
          { id: 'bookings', label: 'Bookings', icon: CalendarDays },
          { id: 'chat', label: 'Messages', icon: MessageCircle },
          { id: 'profile', label: 'My Profile', icon: User },
          { id: 'settings', label: 'Settings', icon: Settings }
        ].map((item) => {
          const Icon = item.icon;
          return <button type="button" key={item.id} className={activeTab === item.id ? 'tm-rail-link active' : 'tm-rail-link'} onClick={() => setActiveTab(item.id)}><Icon size={18}/><span>{item.label}</span>{item.id === 'chat' && conversations.length > 0 && <small>{conversations.length}</small>}</button>;
        })}
        <button type="button" className="tm-rail-create" onClick={() => { setActiveTab('feed'); document.querySelector('.tm-social-compose textarea')?.focus(); }}><span>＋</span> Create Post</button>
        <div className="tm-rail-section-label tm-rail-shortcuts-title">QUICK ACCESS</div>
        <button type="button" className="tm-rail-shortcut" onClick={() => setActiveTab('explore')}><span className="tm-rail-shortcut-icon">✦</span><span>Discover people</span><i/></button>
        <button type="button" className="tm-rail-shortcut" onClick={() => setActiveTab('connections')}><span className="tm-rail-shortcut-icon">◎</span><span>My connections</span><i/></button>
        <button type="button" className="tm-rail-shortcut" onClick={() => setActiveTab('bookings')}><span className="tm-rail-shortcut-icon">▦</span><span>My bookings</span><i/></button>
        <div className="tm-rail-safety"><ShieldCheck size={19}/><strong>Meet respectfully</strong><p>TimeMate is for safe, respectful 18+ companionship.</p></div>
      </aside>

      <main className="tm-dashboard-wrap">

        {error && (
          <div className="tm-alert tm-alert-error">
            <span>{error}</span>

            <button onClick={() => setError('')}>
              <X size={17} />
            </button>
          </div>
        )}

        {success && (
          <div className="tm-alert tm-alert-success">
            <span>{success}</span>

            <button onClick={() => setSuccess('')}>
              <X size={17} />
            </button>
          </div>
        )}

        {dataLoading && (
          <div className="tm-loading-inline">
            <div className="tm-loader" />
            Loading your TimeMate data...
          </div>
        )}

        {/* =================================
            SOCIAL HOME FEED
        ================================= */}
        {activeTab === 'feed' && !isAdmin && (
          <DatingExperienceHome
            role={activeExperienceRole}
            canSwitchRole={canSwitchExperience}
            onSwitchRole={(nextRole) => {
              if (!canSwitchExperience || !['customer', 'companion'].includes(nextRole)) return;
              setActiveExperienceRole(nextRole);
              try { localStorage.setItem('timemate-active-experience-role', nextRole); } catch { /* storage unavailable */ }
              setActiveTab('feed');
            }}
            name={displayName}
            companionStatus={companionProfile?.status || ''}
            bookings={bookings}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'feed' && isAdmin && !platformSettings.public_feed_enabled && (
          <section className="tm-content-card"><EmptyState icon={Home} title="Home Feed is temporarily unavailable" description="The TimeMate Owner has temporarily disabled the community feed." /></section>
        )}

        {activeTab === 'feed' && isAdmin && platformSettings.public_feed_enabled && (
          <section className="tm-social-feed">
            <div className="tm-welcome-section">
              <div>
                <span className="tm-eyebrow">TIMEMATE COMMUNITY</span>
                <h1>Your <span>Home Feed.</span></h1>
                <p>Share a moment, meet people and discover the TimeMate community.</p>
              </div>
              <button className="tm-btn tm-btn-secondary" onClick={loadSocialFeed}>
                Refresh Feed
              </button>
            </div>

            <section className="tm-discover-strip" aria-label="People to discover">
              <div className="tm-discover-strip-heading"><div><h2>People to discover</h2><p>Meet approved TimeMate companions</p></div><button type="button" onClick={() => setActiveTab('explore')}>See all</button></div>
              <div className="tm-discover-strip-list">
                <button type="button" className="tm-discover-person tm-discover-person-explore" onClick={() => setActiveTab('explore')}><span className="tm-discover-person-add">＋</span><strong>Explore</strong></button>
                {filteredCompanions.slice(0, 7).map((person) => {
                  const personName = person.profiles?.full_name || person.full_name || 'TimeMate member';
                  return <button type="button" className="tm-discover-person" key={person.id} onClick={() => { setSelectedCompanion(person); setActiveTab('explore'); }}><Avatar name={personName} image={person.profiles?.avatar_url} size="large"/><strong>{personName}</strong></button>;
                })}
                {!filteredCompanions.length && <span className="tm-discover-empty">New people will appear here as approved profiles join.</span>}
              </div>
            </section>

            {sharedMusicNotice && (
              <div className="tm-music-share-panel" role="status">
                <div className="tm-music-share-copy">
                  <strong><Music size={17} /> Music received from another app</strong>
                  <p>{sharedMusicNotice}</p>
                  {sharedMusicTitle && <small>{sharedMusicTitle}</small>}
                </div>
                {sharedMusicUrl && (
                  <div className="tm-inline-actions">
                    <button className="tm-btn tm-btn-primary tm-btn-small" type="button" onClick={() => { setSocialPostSongTitle(sharedMusicTitle); setSocialPostSongUrl(sharedMusicUrl); setSuccess('Shared music added to your post draft.'); }}>
                      Add to this post
                    </button>
                    <button className="tm-btn tm-btn-secondary tm-btn-small" type="button" onClick={() => { setProfileSongTitle(sharedMusicTitle); setProfileSongUrl(sharedMusicUrl); setActiveTab('profile'); setSuccess('Shared music added to your profile song draft.'); }}>
                      Add to profile
                    </button>
                  </div>
                )}
                <button className="tm-text-btn" type="button" onClick={() => { setSharedMusicNotice(''); setSharedMusicUrl(''); setSharedMusicTitle(''); }}>Dismiss</button>
              </div>
            )}

            <form className="tm-social-compose" onSubmit={createSocialPost}>
              <div className="tm-social-compose-top">
                <Avatar name={displayName} image={profile?.avatar_url} />
                <textarea
                  value={socialPostDraft}
                  onChange={(event) => setSocialPostDraft(event.target.value)}
                  placeholder="What would you like to share with the TimeMate community?"
                  maxLength={5000}
                  rows={3}
                />
              </div>
              <div className="tm-social-compose-bottom">
                <label className="tm-btn tm-btn-secondary tm-upload-btn">
                  <ImageIcon size={16} /> Add Photo / Video
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/quicktime"
                    hidden
                    onChange={(event) => setSocialPostMediaFile(event.target.files?.[0] || null)}
                  />
                </label>
                <small>{socialPostMediaFile ? socialPostMediaFile.name : 'Photos up to 10 MB · Videos up to 50 MB'}</small>
                <label className="tm-btn tm-btn-secondary tm-upload-btn">
                  <Music size={16} /> Add Song File
                  <input type="file" accept="audio/*" hidden onChange={(event) => setSocialPostSongFile(event.target.files?.[0] || null)} />
                </label>
                <small>{socialPostSongFile ? socialPostSongFile.name : 'Audio up to 15 MB'}</small>
                <input className="tm-input" type="text" maxLength={120} placeholder="Song title (optional)" value={socialPostSongTitle} onChange={(event) => setSocialPostSongTitle(event.target.value)} />
                <input className="tm-input" type="url" maxLength={2048} placeholder="Song link (YouTube / Instagram / Facebook / direct HTTPS link)" value={socialPostSongUrl} onChange={(event) => setSocialPostSongUrl(event.target.value)} />
                <button className="tm-btn tm-btn-primary" type="submit" disabled={!socialPostDraft.trim() && !socialPostMediaFile && !socialPostSongFile && !socialPostSongUrl}>
                  Share Post <Send size={16} />
                </button>
              </div>
            </form>

            {socialFeedLoading && <div className="tm-loading-inline">Loading community posts...</div>}
            {!socialFeedLoading && socialPosts.length === 0 && (
              <EmptyState icon={Users} title="Your feed is waiting" description="Be the first to share something with the TimeMate community." />
            )}
            <div className="tm-social-post-list">
              {socialPosts.map((post) => (
                <article className="tm-social-post" key={post.id}>
                  <button
                    type="button"
                    className="tm-social-post-author tm-social-post-author-button"
                    onClick={() => openMemberProfile(post.author)}
                    disabled={!post.author?.id}
                    aria-label={`View ${post.author?.full_name || 'member'} profile`}
                  >
                    <Avatar
                      name={post.author?.full_name || post.author_name_snapshot}
                      image={post.author?.avatar_url || post.author_avatar_url_snapshot}
                    />
                    <span>
                      <strong>{post.author?.full_name || post.author_name_snapshot || 'TimeMate member'}</strong>
                      <small>{formatDateTime(post.created_at)}</small>
                    </span>
                  </button>
                  {post.author_id === user?.id && (
                    <div className="tm-social-owner-actions">
                      {editingSocialPostId === post.id ? (
                        <>
                          <textarea
                            className="tm-input"
                            value={editSocialPostDraft}
                            onChange={(event) => setEditSocialPostDraft(event.target.value)}
                            maxLength={5000}
                            rows={3}
                            aria-label="Edit your post"
                          />
                          <button type="button" className="tm-btn tm-btn-primary" onClick={() => saveSocialPostEdit(post.id)}>Save Edit</button>
                          <button type="button" className="tm-btn tm-btn-secondary" onClick={() => { setEditingSocialPostId(null); setEditSocialPostDraft(''); }}>Cancel</button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="tm-btn tm-btn-secondary" onClick={() => startEditSocialPost(post)}>Edit Post</button>
                          <button type="button" className="tm-btn tm-btn-secondary" onClick={() => deleteSocialPost(post)}>Delete Post</button>
                        </>
                      )}
                    </div>
                  )}
                  {editingSocialPostId !== post.id && post.body && <p className="tm-social-post-body">{post.body}</p>}
                  {post.media_path && (() => {
                    const mediaUrl = supabase.storage.from('timemate-social-media').getPublicUrl(post.media_path).data.publicUrl;
                    const isVideo = /\.(mp4|webm|mov|m4v)$/i.test(post.media_path);
                    return isVideo
                      ? <video className="tm-social-post-media" src={mediaUrl} controls playsInline preload="metadata" />
                      : <img className="tm-social-post-media" src={mediaUrl} alt="Community post" loading="lazy" />;
                  })()}
                  {post.song_audio_path && (
                    <div className="tm-social-post-song">
                      <strong><Music size={16} /> {post.song_title || 'Post song'}</strong>
                      <audio controls preload="none" src={supabase.storage.from('timemate-social-media').getPublicUrl(post.song_audio_path).data.publicUrl}>Your browser does not support audio playback.</audio>
                    </div>
                  )}
                  {post.song_url && (
                    <a className="tm-btn tm-btn-secondary" href={post.song_url} target="_blank" rel="noopener noreferrer">
                      <Music size={16} /> {post.song_title || 'Open song link'}
                    </a>
                  )}
                  <div className="tm-social-post-actions">
                    <button
                      type="button"
                      className={post.likes?.some((like) => like.user_id === user.id) ? 'liked' : ''}
                      onClick={() => toggleSocialLike(post)}
                    >
                      <Heart size={17} /> {post.likes?.length || 0} Likes
                    </button>
                    <span><MessageCircle size={17} /> {post.comments?.length || 0} Comments</span>
                  </div>
                  {post.comments?.length > 0 && (
                    <div className="tm-social-comments">
                      {post.comments.map((comment) => (
                        <div className="tm-social-comment" key={comment.id}>
                          <div className="tm-social-comment-heading">
                            <strong>{comment.author?.full_name || 'TimeMate member'}</strong>
                            {comment.user_id === user?.id && (
                              <button type="button" className="tm-social-comment-delete" onClick={() => deleteSocialComment(comment)} aria-label="Delete your comment">Delete</button>
                            )}
                          </div>
                          <p>{comment.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {post.comments_enabled && platformSettings.comments_enabled && (
                    <form className="tm-social-comment-form" onSubmit={(event) => addSocialComment(event, post.id)}>
                      <input
                        value={socialCommentDrafts[post.id] || ''}
                        onChange={(event) => setSocialCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))}
                        placeholder="Write a comment..."
                        maxLength={2000}
                      />
                      <button type="submit" disabled={!(socialCommentDrafts[post.id] || '').trim()}>Comment</button>
                    </form>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* =================================
            EXPLORE PAGE
        ================================= */}

        {activeTab === 'explore' && (
          <section>
            <div className="tm-welcome-section">
              <div>
                <span className="tm-eyebrow">
                  DISCOVER NEW EXPERIENCES
                </span>

                <h1>
                  Find your next
                  <span> TimeMate.</span>
                </h1>

                <p>
                  Discover companions and plan
                  meaningful activities together.
                </p>
              </div>

              <button
                className="tm-btn tm-btn-primary"
                onClick={() => setActiveTab('apply')}
              >
                Become a Companion
                <ChevronRight size={17} />
              </button>
            </div>

            <div className="tm-search-bar">
              <Search size={20} />

              <input
                type="search"
                placeholder="Search by name, city or interest..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />

              <button onClick={loadCompanions}>
                Search
              </button>
            </div>

            <div className="tm-explore-filters" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))',gap:10,marginTop:12}}>
              <label className="tm-filter-field">
                <span>Filter by country</span>
                <select className="tm-input" value={selectedCountryFilter} onChange={(event) => setSelectedCountryFilter(event.target.value)}>
                  <option value="all">All countries</option>
                  {companionCountryOptions.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
                </select>
              </label>
              <label className="tm-filter-field">
                <span>Filter by activity</span>
                <select className="tm-input" value={selectedActivityFilter} onChange={(event) => setSelectedActivityFilter(event.target.value)}>
                  <option value="all">All activities</option>
                  {companionActivityOptions.map((activity) => <option key={activity} value={activity}>{activity}</option>)}
                </select>
              </label>
              <div style={{display:'flex',alignItems:'end'}}>
                <button
                  type="button"
                  className="tm-btn tm-btn-secondary tm-btn-small"
                  onClick={() => {
                    setSearchText('');
                    setSelectedCountryFilter('all');
                    setSelectedActivityFilter('all');
                  }}
                  disabled={!searchText && selectedCountryFilter === 'all' && selectedActivityFilter === 'all'}
                >
                  Clear filters
                </button>
              </div>
            </div>

            <div className="tm-section-heading">
              <div>
                <h2>Explore Companions</h2>
                <p>
                  {filteredCompanions.length} companions available
                </p>
              </div>
            </div>

            {filteredCompanions.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No companions found"
                description="Try another search or check back later."
              />
            ) : (
              <div className="tm-companion-grid">
                {filteredCompanions.map((companion) => {
                  const name =
                    companion.profiles?.full_name ||
                    'TimeMate Companion';

                  const existingConnectionRequest = connectionRequests.find((item) =>
                    item.sender_id === user?.id &&
                    item.receiver_id === companion.user_id &&
                    ['pending', 'accepted'].includes(item.status)
                  );

                  return (
                    <article
                      className="tm-companion-card"
                      key={companion.id}
                    >
                      <div className="tm-companion-cover">
                        <div className="tm-verified-label">
                          <ShieldCheck size={15} />
                          Approved
                        </div>

                        <Avatar
                          name={name}
                          image={companion.profile_photo_path ? supabase.storage.from('avatars').getPublicUrl(companion.profile_photo_path).data.publicUrl : companion.profiles?.avatar_url}
                          size="large"
                        />

                        <button
                          className="tm-favorite-btn"
                          title="Add to favorites"
                          onClick={() =>
                            toggleFavorite(companion.id)
                          }
                        >
                          <Heart size={18} />
                        </button>
                      </div>

                      <div className="tm-companion-body">
                        <h3>{name}</h3>

                        <div className="tm-profile-type-line">
                          <span className="tm-profile-type-badge">Companion</span>
                          {companion.profiles?.gender && <span className="tm-profile-gender-badge">{companion.profiles.gender}</span>}
                        </div>

                        <p className="tm-location">
                          <MapPin size={15} />
                          {[companion.city || companion.profiles?.city, COUNTRY_BY_CODE[companion.country_code || companion.profiles?.country_code]?.name || companion.country_code].filter(Boolean).join(', ') || 'Location not provided'}
                        </p>

                        <p className="tm-companion-bio">
                          {companion.bio ||
                            'Discover activities and shared experiences.'}
                        </p>

                        <div className="tm-activity-tags">
                          {(companion.activities || [])
                            .slice(0, 3)
                            .map((activity) => (
                              <span key={activity}>
                                {activity}
                              </span>
                            ))}
                        </div>

                        <div className="tm-companion-bottom">
                          <div>
                            <strong>
                              {formatCurrency(companion.hourly_rate, companion.currency_code || 'INR')}
                            </strong>
                            <small> / hour</small>
                          </div>

                          <div className="tm-companion-card-actions">
                            <button
                              className="tm-btn tm-btn-secondary tm-btn-small"
                              disabled={Boolean(existingConnectionRequest)}
                              onClick={() => sendConnectionRequest(companion.user_id)}
                            >
                              {existingConnectionRequest?.status === 'accepted'
                                ? 'Connected'
                                : existingConnectionRequest?.status === 'pending'
                                  ? 'Request Sent'
                                  : 'Connect'}
                            </button>
                            <button
                              className="tm-btn tm-btn-primary tm-btn-small"
                              disabled={companion.is_available === false}
                              onClick={() =>
                                setSelectedCompanion(companion)
                              }
                            >
                              {companion.is_available === false
                                ? 'Unavailable'
                                : 'Book Now'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {selectedAdminUser && isAdmin && (
          <div className="tm-modal-overlay" role="presentation" onClick={() => setSelectedAdminUser(null)}>
            <div className="tm-modal tm-admin-user-detail-modal" role="dialog" aria-modal="true" aria-label="User profile details" onClick={(event) => event.stopPropagation()}>
              <div className="tm-modal-heading">
                <div>
                  <span className="tm-owner-eyebrow">OWNER ONLY · USER RECORD</span>
                  <h2>{selectedAdminUser.full_name || 'TimeMate Member'}</h2>
                  <p>{adminApplications.some(item => item.user_id === selectedAdminUser.id) ? 'Companion account' : 'Customer / Member account'}</p>
                </div>
                <button className="tm-icon-btn" type="button" onClick={() => setSelectedAdminUser(null)} aria-label="Close profile details"><X size={20}/></button>
              </div>
              {selectedAdminUser.avatar_url && <img className="tm-admin-user-avatar" src={selectedAdminUser.avatar_url} alt="User profile" />}
              <div className="tm-admin-user-detail-grid">
                <div><small>Full name</small><strong>{selectedAdminUser.full_name || '—'}</strong></div>
                <div><small>Account type</small><strong>{adminApplications.some(item => item.user_id === selectedAdminUser.id) ? 'Companion' : 'Customer / Member'}</strong></div>
                <div><small>City</small><strong>{selectedAdminUser.city || '—'}</strong></div>
                <div><small>Date of birth</small><strong>{selectedAdminUser.date_of_birth || '—'}</strong></div>
                <div><small>Gender</small><strong>{selectedAdminUser.gender || '—'}</strong></div>
                <div><small>Account status</small><strong>{selectedAdminUser.is_active === false ? 'Disabled' : 'Active'}</strong></div>
                <div><small>Joined</small><strong>{formatDate(selectedAdminUser.created_at)}</strong></div>
                <div><small>User ID</small><strong className="tm-admin-user-id">{selectedAdminUser.id}</strong></div>
                <div className="tm-admin-user-detail-wide"><small>Bio</small><p>{selectedAdminUser.bio || 'No bio added.'}</p></div>
                <div className="tm-admin-user-detail-wide"><small>Interests</small><p>{Array.isArray(selectedAdminUser.interests) && selectedAdminUser.interests.length ? selectedAdminUser.interests.join(', ') : 'Not provided'}</p></div>
                <div className="tm-admin-user-detail-wide"><small>Looking for</small><p>{selectedAdminUser.looking_for || 'Not provided'}</p></div>
                {adminApplications.filter(item => item.user_id === selectedAdminUser.id).map(item => (
                  <div className="tm-admin-user-detail-wide" key={item.id}>
                    <small>Companion details · {item.status || 'Application'}</small>
                    <p>City: {item.city || '—'} · Hourly rate: {item.hourly_rate ? formatCurrency(item.hourly_rate) : '—'}</p>
                    <p>Bio: {item.bio || 'Not provided'}</p>
                    <p>Activities: {Array.isArray(item.activities) ? item.activities.join(', ') : 'Not provided'}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* =================================
            BOOKING DIALOG
        ================================= */}

        {selectedCompanion && (
          <div className="tm-modal-overlay">
            <div className="tm-modal">
              <div className="tm-modal-heading">
                <div>
                  <h2>Request a Booking</h2>
                  <p>
                    With{' '}
                    {selectedCompanion.profiles?.full_name ||
                      'TimeMate Companion'}
                  </p>
                </div>

                <button
                  className="tm-icon-btn"
                  onClick={() => setSelectedCompanion(null)}
                >
                  <X size={20} />
                </button>
              </div>

              <form
                className="tm-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  createBooking(selectedCompanion);
                }}
              >
                <label>Start Date & Time ({profile?.timezone || 'your profile time zone'})</label>
                <small className="tm-form-hint">The companion will see this same booking in their own saved time zone.</small>

                <input
                  className="tm-input"
                  type="datetime-local"
                  value={bookingForm.startTime}
                  min={dateTimeLocalValue(new Date(), profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata')}
                  step="900"
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setBookingForm((previous) => ({
                      ...previous,
                      startTime: nextStart,
                      endTime: previous.endTime && dateTimeLocalToUtc(previous.endTime, profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata') > dateTimeLocalToUtc(nextStart, profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata') ? previous.endTime : ''
                    }));
                  }}
                  required
                />

                <label>End Date & Time</label>

                <input
                  className="tm-input"
                  type="datetime-local"
                  value={bookingForm.endTime}
                  min={bookingForm.startTime || dateTimeLocalValue(new Date(), profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata')}
                  step="900"
                  onChange={(e) =>
                    setBookingForm((previous) => ({
                      ...previous,
                      endTime: e.target.value
                    }))
                  }
                  required
                />

                <label>Meeting Location</label>

                <input
                  className="tm-input"
                  type="text"
                  placeholder="Enter agreed meeting place"
                  value={bookingForm.location}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      location: e.target.value
                    })
                  }
                  required
                />

                <label>Additional Notes</label>

                <textarea
                  className="tm-input"
                  rows="3"
                  placeholder="Tell the companion about your plan..."
                  value={bookingForm.notes}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      notes: e.target.value
                    })
                  }
                />

                <p className="tm-muted">
                  Estimated hourly rate:{' '}
                  {formatCurrency(selectedCompanion.hourly_rate, selectedCompanion.currency_code || 'INR')}
                </p>

                <button
                  type="submit"
                  className="tm-btn tm-btn-primary tm-btn-full"
                >
                  Send Booking Request
                </button>
              </form>
            </div>
          </div>
        )}

        {/* =================================
            PAYMENTS & WALLET PAGE
        ================================= */}
        {activeTab === 'payouts' && (
          <section className="tm-content-card tm-personal-settings-page">
            <div className="tm-section-heading">
              <div>
                <h1><Wallet size={23}/> Payments & Wallet</h1>
                <p>View verified customer payments, companion earnings, wallet activity and payout requests.</p>
              </div>
              <button className="tm-btn tm-btn-secondary" type="button" onClick={async () => {
                await loadMyPaymentRecords();
                if (companionProfile?.id) await Promise.all([loadMyPayoutRequests(), loadWalletData()]);
              }}>Refresh</button>
            </div>

            <section className="tm-personal-settings-group tm-member-support">
              <h2>Payment History</h2>
              {myPaymentRecords.length === 0 ? (
                <p className="tm-owner-empty">No verified payment records are available for this account yet.</p>
              ) : myPaymentRecords.map(record => {
                const isCompanionRecord = record.companion_user_id === user.id;
                return (
                  <article className="tm-member-ticket" key={record.booking_id}>
                    <div><strong>{formatCurrency(Number(record.gross_paise || 0) / 100)}</strong><StatusBadge status={record.payment_status}/></div>
                    <small>{formatDate(record.paid_at)} · Booking {String(record.booking_id).slice(0,8)}</small>
                    <p>Platform commission: {formatCurrency(Number(record.commission_paise || 0) / 100)} ({(Number(record.commission_bps || 0) / 100).toFixed(2)}%)</p>
                    {isCompanionRecord && <p>Your net earning: {formatCurrency(Number(record.companion_net_paise || 0) / 100)}</p>}
                    {record.razorpay_payment_id && <small>Payment ID: {record.razorpay_payment_id}</small>}
                  </article>
                );
              })}
            </section>

            {companionProfile?.id && (
              <>
                <section className="tm-personal-settings-group tm-member-support">
                  <h2>Companion Wallet & Payouts</h2>
                  <p>Your available balance comes from verified customer payments, less payout holds. Earnings are released after both sides confirm booking completion. Payouts are reviewed by the Owner. Never enter bank passwords, OTPs or card details.</p>
                  <div className="tm-owner-metrics">
                    <article className="tm-owner-metric"><span>Available wallet balance</span><strong>{formatCurrency(walletBalancePaise / 100)}</strong><small>Eligible balance for payout request</small></article>
                    <article className="tm-owner-metric"><span>Pending booking earnings</span><strong>{formatCurrency(walletPendingPaise / 100)}</strong><small>Awaiting booking completion confirmation</small></article>
                  </div>
                  <form className="tm-member-support-form" onSubmit={submitPayoutRequest}>
                    <label>Requested amount (INR)</label>
                    <input className="tm-input" type="number" min="1" step="0.01" required value={payoutForm.amount} onChange={event => setPayoutForm(current => ({...current,amount:event.target.value}))} placeholder="Enter amount"/>
                    <label>UPI ID (bank payouts will be enabled with RazorpayX)</label>
                    <input className="tm-input" maxLength="120" required value={payoutForm.payoutDestination} onChange={event => setPayoutForm(current => ({...current,payoutDestination:event.target.value}))} placeholder="name@upi"/>
                    <button className="tm-btn tm-btn-primary" type="submit" disabled={payoutSubmitting}>{payoutSubmitting ? 'Submitting…' : 'Submit Payout Request'}</button>
                  </form>
                </section>

                <section className="tm-personal-settings-group tm-member-support">
                  <h2>Wallet Activity</h2>
                  {walletLedger.length === 0 ? <p className="tm-owner-empty">Verified booking earnings will appear here after customer payment and completion.</p> : walletLedger.map(entry => (
                    <article className="tm-member-ticket" key={entry.id}>
                      <div><strong>{entry.entry_type.replaceAll('_',' ')}</strong><StatusBadge status={entry.entry_type}/></div>
                      <small>{formatDate(entry.created_at)} · {entry.reference || 'TimeMate wallet'}</small>
                      <p>{entry.amount_paise >= 0 ? '+' : ''}{formatCurrency(Number(entry.amount_paise) / 100)}</p>
                    </article>
                  ))}
                </section>

                <section className="tm-personal-settings-group tm-member-support">
                  <h2>My Payout Requests</h2>
                  {myPayoutRequests.length === 0 ? <p className="tm-owner-empty">No payout requests submitted yet.</p> : myPayoutRequests.map(request => (
                    <article className="tm-member-ticket" key={request.id}>
                      <div><strong>{formatCurrency(request.amount)}</strong><StatusBadge status={request.status}/></div>
                      <small>{formatDate(request.created_at)}{request.payout_destination ? ' · '+request.payout_destination : ''}</small>
                      {request.admin_note && <p>Owner note: {request.admin_note}</p>}
                      {request.payment_reference && <p>Payment reference: {request.payment_reference}</p>}
                    </article>
                  ))}
                </section>
              </>
            )}
          </section>
        )}

        {/* =================================
            BOOKINGS PAGE
        ================================= */}

        {activeTab === 'bookings' && (
          <section>
            <div className="tm-section-heading">
              <div>
                <h1>{activeExperienceRole === 'companion' && !isAdmin ? 'Booking Requests & Schedule' : 'My Bookings'}</h1>
                <p>{activeExperienceRole === 'companion' && !isAdmin ? 'Review customer requests and manage accepted bookings.' : 'Track your upcoming, active and completed experiences.'}</p>
              </div>

              <button
                className="tm-btn tm-btn-secondary"
                onClick={loadBookings}
              >
                {uiText.refresh}
              </button>
            </div>

            <details className="tm-calendar-disclosure">
              <summary className="tm-calendar-disclosure-trigger">
                <span className="tm-calendar-disclosure-icon"><CalendarDays size={20} /></span>
                <span className="tm-calendar-disclosure-copy">
                  <strong>{uiLanguage === 'hi' ? 'बुकिंग कैलेंडर' : 'Booking Calendar'}</strong>
                  <small>{uiLanguage === 'hi' ? 'कैलेंडर देखने के लिए टैप करें' : 'Tap to view your booking schedule'}</small>
                </span>
                <span className="tm-calendar-disclosure-action">{uiLanguage === 'hi' ? 'खोलें' : 'Open'} <ChevronDown size={17} /></span>
              </summary>
              <BookingCalendarPanel bookings={bookings.filter((booking) => ['pending', 'confirmed'].includes(booking.status))} language={uiLanguage} timezone={profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'} />
            </details>

            <div className="tm-booking-filter-bar" role="group" aria-label="Filter bookings">
              {[
                ['all', 'All'],
                ['upcoming', 'Upcoming'],
                ['active', 'Active'],
                ['completed', 'Completed'],
                ['cancelled', 'Cancelled'],
                ['pending', 'Pending']
              ].map(([key, label]) => (
                <button key={key} type="button" className={bookingViewFilter === key ? 'active' : ''} aria-pressed={bookingViewFilter === key} onClick={() => setBookingViewFilter(key)}>
                  {label}
                  <span>{bookings.filter((booking) => {
                    const now = Date.now();
                    const start = new Date(booking.start_time).getTime();
                    const end = new Date(booking.end_time).getTime();
                    if (key === 'all') return true;
                    if (key === 'upcoming') return booking.status === 'confirmed' && start > now;
                    if (key === 'active') return booking.status === 'confirmed' && start <= now && end > now;
                    if (key === 'completed') return booking.status === 'completed' || (booking.status === 'confirmed' && Boolean(booking.customer_completed_at && booking.companion_completed_at));
                    if (key === 'cancelled') return ['cancelled', 'rejected', 'expired'].includes(booking.status);
                    return booking.status === key;
                  }).length}</span>
                </button>
              ))}
            </div>

            {bookings.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No bookings yet"
                description="Your booking requests will appear here."
              />
            ) : (
              <div className="tm-list">
                {bookings.filter((booking) => {
                  const now = Date.now();
                  const start = new Date(booking.start_time).getTime();
                  const end = new Date(booking.end_time).getTime();
                  if (bookingViewFilter === 'all') return true;
                  if (bookingViewFilter === 'upcoming') return booking.status === 'confirmed' && start > now;
                  if (bookingViewFilter === 'active') return booking.status === 'confirmed' && start <= now && end > now;
                  if (bookingViewFilter === 'completed') return booking.status === 'completed' || (booking.status === 'confirmed' && Boolean(booking.customer_completed_at && booking.companion_completed_at));
                  if (bookingViewFilter === 'cancelled') return ['cancelled', 'rejected', 'expired'].includes(booking.status);
                  return booking.status === bookingViewFilter;
                }).map((booking) => {
                  const isCustomer =
                    booking.customer_id === user.id;

                  const isCompanion =
                    booking.companion_id === companionProfile?.id;

                  return (
                    <article
                      className="tm-list-card"
                      key={booking.id}
                    >
                      <div className="tm-list-card-main">
                        <div className="tm-list-icon">
                          <CalendarDays size={23} />
                        </div>

                        <div>
                          <h3>
                            {isCustomer
                              ? 'Companion Booking'
                              : 'Customer Booking'}
                          </h3>

                          <p>
                            {formatDateTime(booking.start_time)}
                          </p>

                          <p className="tm-booking-detail">
                            <MapPin size={14} />
                            <strong>Meeting location:</strong>{' '}
                            {booking.meeting_location || 'Not provided'}
                          </p>

                          {booking.notes && (
                            <p className="tm-booking-detail">
                              <strong>Customer notes:</strong>{' '}
                              {booking.notes}
                            </p>
                          )}

                          <strong>
                            {formatCurrency(booking.total_amount)}
                          </strong>
                        </div>
                      </div>

                      <div className="tm-list-actions">
                        <StatusBadge status={booking.status} />
                        {booking.status === 'confirmed' && booking.companion_completed_at && !booking.customer_completed_at && (
                          <p className="tm-booking-detail"><strong>Awaiting your completion confirmation</strong></p>
                        )}
                        {booking.status === 'confirmed' && !booking.companion_completed_at && isCustomer && (
                          <p className="tm-booking-detail">Waiting for the companion to mark this service complete.</p>
                        )}
                        {booking.status === 'confirmed' && booking.companion_completed_at && !booking.customer_completed_at && isCompanion && (
                          <p className="tm-booking-detail"><strong>Completion submitted · Waiting for customer confirmation</strong></p>
                        )}

                        {booking.status === 'pending' &&
                          isCompanion && (
                            <>
                              <button
                                className="tm-btn tm-btn-primary tm-btn-small"
                                onClick={() =>
                                  updateBookingStatus(
                                    booking.id,
                                    'confirmed'
                                  )
                                }
                              >
                                Accept
                              </button>

                              <button
                                className="tm-btn tm-btn-danger tm-btn-small"
                                onClick={() =>
                                  updateBookingStatus(
                                    booking.id,
                                    'rejected'
                                  )
                                }
                              >
                                Reject
                              </button>
                            </>
                          )}

                        {isCustomer && ['pending', 'confirmed'].includes(booking.status) && (
                          <button
                            className="tm-btn tm-btn-secondary tm-btn-small"
                            onClick={() => updateBookingStatus(booking.id, 'cancelled')}
                          >
                            Cancel booking
                          </button>
                        )}

                        {booking.status === 'confirmed' && isCustomer && !booking.financial && (booking.currency_code || 'INR') === 'INR' && (
                          <button type="button" className="tm-btn tm-btn-primary tm-btn-small" disabled={payingBookingId === booking.id} onClick={() => payForBooking(booking)}>
                            <Wallet size={15}/>{payingBookingId === booking.id ? 'Preparing payment…' : 'Pay now'}
                          </button>
                        )}
                        {booking.status === 'confirmed' && isCustomer && !booking.financial && (booking.currency_code || 'INR') !== 'INR' && (
                          <p className="tm-booking-detail">International booking confirmed. Payment collection will be enabled separately.</p>
                        )}
                        {booking.financial && (
                          <p className="tm-booking-detail"><strong>Payment received:</strong> {formatCurrency(Number(booking.financial.gross_paise) / 100)} · <StatusBadge status={booking.financial.payment_status}/></p>
                        )}
                        {booking.status === 'confirmed' && (
                          <button
                            className="tm-btn tm-btn-primary tm-btn-small"
                            onClick={() =>
                              openConversation(booking)
                            }
                          >
                            <MessageCircle size={15} />
                            Chat
                          </button>
                        )}

                        {booking.status === 'confirmed' &&
                          isCompanion && !booking.companion_completed_at && (
                            <button
                              className="tm-btn tm-btn-primary tm-btn-small"
                              onClick={() => requestBookingCompletion(booking.id)}
                            >
                              Mark as Completed
                            </button>
                          )}

                        {booking.status === 'confirmed' &&
                          isCustomer && booking.companion_completed_at && !booking.customer_completed_at && (
                            <button
                              className="tm-btn tm-btn-primary tm-btn-small"
                              onClick={() => confirmBookingCompletion(booking.id)}
                            >
                              Confirm Completion
                            </button>
                          )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* =================================
            CHAT PAGE
        ================================= */}

        {activeTab === 'connections' && (
          <section className="tm-content-section">
            <div className="tm-section-heading">
              <div>
                <span className="tm-eyebrow">YOUR COMMUNITY</span>
                <h2>{t('Connections','कनेक्शन')}</h2>
                <p>Manage connection requests and people you have connected with.</p>
              </div>
              <button className="tm-btn tm-btn-secondary tm-btn-small" onClick={loadConnectionsData}>
                Refresh
              </button>
            </div>

            <div className="tm-panel">
              <h3>{t('Incoming requests','आने वाले अनुरोध')}</h3>
              {connectionRequests.filter((item) => item.receiver_id === user?.id && item.status === 'pending').length === 0 ? (
                <p className="tm-muted">You have no new connection requests.</p>
              ) : connectionRequests.filter((item) => item.receiver_id === user?.id && item.status === 'pending').map((item) => (
                <div className="tm-list-row" key={item.id}>
                  <div>
                    <strong>{item.other_profile?.full_name || 'TimeMate member'}</strong>
                    <div className="tm-profile-type-line">{item.other_profile?.gender && <span className="tm-profile-gender-badge">{item.other_profile.gender}</span>}<span className="tm-profile-type-badge">{item.other_profile?.account_type || 'Member'}</span></div>
                    <p>{item.other_profile?.city || 'City not provided'} · Sent {new Date(item.created_at).toLocaleDateString(getAppLocale())}</p>
                  </div>
                  <div className="tm-inline-actions">
                    <button className="tm-btn tm-btn-primary tm-btn-small" onClick={() => respondToConnectionRequest(item.id, 'accepted')}>Accept</button>
                    <button className="tm-btn tm-btn-secondary tm-btn-small" onClick={() => respondToConnectionRequest(item.id, 'rejected')}>Decline</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="tm-panel">
              <h3>{t('My connections','मेरे कनेक्शन')} ({connections.length})</h3>
              {connections.length === 0 ? (
                <p className="tm-muted">Accepted connections will appear here.</p>
              ) : connections.map((item) => (
                <div className="tm-list-row" key={item.id}>
                  <div>
                    <strong>{item.other_profile?.full_name || 'TimeMate member'}</strong>
                    <div className="tm-profile-type-line">{item.other_profile?.gender && <span className="tm-profile-gender-badge">{item.other_profile.gender}</span>}<span className="tm-profile-type-badge">{item.other_profile?.account_type || 'Member'}</span></div>
                    <p>{item.other_profile?.city || 'City not provided'} · Connected {new Date(item.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="tm-inline-actions">
                    <span className="tm-status-badge">Connected</span>
                    <button className="tm-btn tm-btn-secondary tm-btn-small" onClick={() => openMemberProfile(item.other_profile)}>View ID</button>
                    <button className="tm-btn tm-btn-primary tm-btn-small" onClick={() => openConversation(item)}>Chat</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="tm-panel">
              <h3>{t('Sent requests','भेजे गए अनुरोध')}</h3>
              {connectionRequests.filter((item) => item.sender_id === user?.id && item.status === 'pending').length === 0 ? (
                <p className="tm-muted">No pending sent requests.</p>
              ) : connectionRequests.filter((item) => item.sender_id === user?.id && item.status === 'pending').map((item) => (
                <div className="tm-list-row" key={item.id}>
                  <div>
                    <strong>{item.other_profile?.full_name || 'TimeMate member'}</strong>
                    <div className="tm-profile-type-line">{item.other_profile?.gender && <span className="tm-profile-gender-badge">{item.other_profile.gender}</span>}<span className="tm-profile-type-badge">{item.other_profile?.account_type || 'Member'}</span></div>
                    <p>{item.other_profile?.city || 'City not provided'} · Waiting for response</p>
                  </div>
                  <span className="tm-status-badge">Pending</span>
                </div>
              ))}
            </div>

            <div className="tm-panel">
              <h3>Full Profile Access Requests</h3>
              {profileAccessRequests.filter((item) => item.profile_owner_id === user?.id && item.status === 'pending').length === 0 ? (
                <p className="tm-muted">No pending full-profile requests.</p>
              ) : profileAccessRequests.filter((item) => item.profile_owner_id === user?.id && item.status === 'pending').map((item) => (
                <div className="tm-list-row" key={item.id}>
                  <div><strong>{item.other_profile?.full_name || 'Connected member'}</strong><p>Requests permission to view your full profile, posts and updates.</p></div>
                  <div className="tm-inline-actions">
                    <button className="tm-btn tm-btn-primary tm-btn-small" onClick={() => respondToProfileAccessRequest(item.id, 'approved')}>Approve</button>
                    <button className="tm-btn tm-btn-secondary tm-btn-small" onClick={() => respondToProfileAccessRequest(item.id, 'rejected')}>Decline</button>
                  </div>
                </div>
              ))}
              {profileAccessRequests.filter((item) => item.profile_owner_id === user?.id && item.status === 'approved').map((item) => (
                <div className="tm-list-row" key={item.id}>
                  <div><strong>Full profile access is active</strong><p>You can revoke this member's access anytime.</p></div>
                  <button className="tm-btn tm-btn-danger tm-btn-small" onClick={() => respondToProfileAccessRequest(item.id, 'revoked')}>Revoke</button>
                </div>
              ))}
            </div>
          </section>
        )}

        {selectedProfilePreview && (
          <div className="tm-photo-viewer-backdrop" role="dialog" aria-modal="true" aria-label="Member profile preview">
            <div className="tm-photo-viewer tm-member-preview">
              <div className="tm-photo-viewer-heading">
                <div><h3>Member Profile</h3><p>{selectedProfilePreview.is_full_access ? 'Full access approved' : 'Limited profile preview'}</p></div>
                <button type="button" className="tm-photo-viewer-close" onClick={() => setSelectedProfilePreview(null)} aria-label="Close profile"><X size={20}/></button>
              </div>
              <div className="tm-member-preview-identity">
                <Avatar name={selectedProfilePreview.full_name || 'TimeMate member'} image={selectedProfilePreview.avatar_url} size="large"/>
                <div><h3>{selectedProfilePreview.full_name || 'TimeMate member'}</h3><p>{[selectedProfilePreview.city, selectedProfilePreview.region, selectedProfilePreview.country_code].filter(Boolean).join(', ') || 'Location not shared'}</p></div>
              </div>
              <div className="tm-member-preview-section"><strong>About</strong><p>{selectedProfilePreview.bio || 'No public about information added.'}</p></div>
              {selectedProfilePreview.is_full_access ? (
                <>
                  <div className="tm-member-preview-section"><strong>Interests</strong><p>{(selectedProfilePreview.interests || []).join(' · ') || 'No interests added.'}</p></div>
                  <div className="tm-member-preview-section"><strong>Looking for</strong><p>{selectedProfilePreview.looking_for || 'Not specified.'}</p></div>
                  <div className="tm-member-preview-section"><strong>Posts & updates</strong>
                    {selectedProfilePostsLoading ? <p>Loading posts…</p> : selectedProfilePosts.length ? selectedProfilePosts.map((post) => (
                      <article className="tm-member-post" key={post.id}>
                        {post.body && <p>{post.body}</p>}
                        {post.song_title && <small>♪ {post.song_title}</small>}
                        <time>{new Date(post.created_at).toLocaleString()}</time>
                      </article>
                    )) : <p>No posts shared yet.</p>}
                  </div>
                </>
              ) : (
                <div className="tm-member-preview-locked"><Lock size={18}/><div><strong>Posts and updates are locked</strong><p>Ask this member for permission to view their complete profile and posts.</p></div></div>
              )}
              {!selectedProfilePreview.is_full_access && (() => {
                const access = profileAccessRequests.find((item) => item.requester_id === user?.id && item.profile_owner_id === selectedProfilePreview.id);
                return access?.status === 'pending'
                  ? <span className="tm-status-badge">Access request pending</span>
                  : access?.status === 'rejected'
                    ? <span className="tm-status-badge">Request declined</span>
                    : <button type="button" className="tm-btn tm-btn-primary tm-btn-full" onClick={() => requestFullProfileAccess(selectedProfilePreview.id)}>Request Full Profile Access</button>;
              })()}
            </div>
          </div>
        )}

        {activeTab === 'chat' && (
          <section className="tm-chat-page">
            <div className="tm-section-heading">
              <div>
                <h1>Private Messages</h1>
                <p>
                  Private chat with people you have connected with, or through confirmed bookings.
                </p>
              </div>
            </div>

            <form className="tm-chat-searchbar" onSubmit={searchChatUsers}>
              <Search size={20}/>
              <input type="search" value={chatSearchText} minLength={2} placeholder="Search people by name or city..." aria-label="Search TimeMate users"
                onChange={(event) => { setChatSearchText(event.target.value); setChatSearchDone(false); }}/>
              {chatSearchText && <button type="button" className="tm-chat-search-clear" onClick={() => { setChatSearchText(''); setChatSearchResults([]); setChatSearchDone(false); }} aria-label="Clear search"><X size={17}/></button>}
              <button type="submit" className="tm-btn tm-btn-primary" disabled={chatSearchLoading || chatSearchText.trim().length < 2}>{chatSearchLoading ? 'Searching…' : 'Search'}</button>
            </form>
            {(chatSearchDone || chatSearchLoading) && (
              <div className="tm-chat-search-results">
                <div className="tm-chat-search-results-title"><strong>People</strong><span>{chatSearchLoading ? 'Searching members…' : chatSearchResults.length + ' found'}</span></div>
                {!chatSearchLoading && chatSearchResults.length === 0 && <p className="tm-chat-search-empty">No active members found. Try another name or city.</p>}
                {chatSearchResults.map((person) => (
                  <div className="tm-chat-search-person" key={person.id}>
                    <Avatar name={person.full_name} image={person.avatar_url} size="large"/>
                    <div className="tm-chat-search-person-info"><strong>{person.full_name || 'TimeMate member'}</strong><span>{person.city || 'City not added'}</span></div>
                    {person.connection_status === 'connected' ? <button type="button" className="tm-btn tm-btn-primary tm-btn-small" onClick={() => openConversation({ other_user_id: person.id })}>Message</button>
                      : person.connection_status === 'sent' ? <span className="tm-chat-request-state">Request sent</span>
                      : person.connection_status === 'received' ? <button type="button" className="tm-btn tm-btn-primary tm-btn-small" onClick={() => respondToConnectionRequest(person.request_id, 'accepted')}>Accept</button>
                      : <button type="button" className="tm-btn tm-btn-secondary tm-btn-small" onClick={() => sendConnectionRequest(person.id)}>Connect</button>}
                  </div>
                ))}
              </div>
            )}

            <div className="tm-chat-workspace">
              <aside className={`tm-chat-sidebar ${selectedConversation ? 'tm-chat-sidebar-mobile-hidden' : ''}`}>
                <div className="tm-chat-sidebar-heading">
                  <div><strong>{showArchivedChats ? 'Archived chats' : 'Chats'}</strong><span>{visibleConnections.length + chatBookingContacts.length} conversations</span></div>
                  <button type="button" className="tm-chat-archive-toggle" onClick={() => setShowArchivedChats((value) => !value)}>{showArchivedChats ? 'Back to chats' : 'Archived'}</button>
                  <MessageCircle size={20}/>
                </div>
                <div className="tm-chat-sidebar-list">
                  {visibleConnections.map((connection) => (
                    <button type="button" className={`tm-chat-list-item ${selectedConversation?.other_profile?.id === connection.other_user_id ? 'is-active' : ''}`} key={`connection-${connection.id}`} onClick={() => openConversation(connection)}>
                      <Avatar name={connection.other_profile?.full_name} image={connection.other_profile?.avatar_url} size="large"/>
                      <span className="tm-chat-list-copy"><strong>{connection.other_profile?.full_name || 'Connected member'}</strong><small>{connection.other_profile?.city || 'Connection chat'}</small></span><ChevronRight size={16}/>
                    </button>
                  ))}
                  {chatBookingContacts.map((booking) => (
                    <button type="button" className="tm-chat-list-item" key={`booking-${booking.id}`} onClick={() => openConversation(booking)}>
                      <Avatar name={booking.other_profile?.full_name} image={booking.other_profile?.avatar_url} size="large"/>
                      <span className="tm-chat-list-copy"><strong>{booking.other_profile?.full_name || 'Booking member'}</strong><small>Confirmed booking · {booking.other_profile?.city || 'TimeMate'}</small></span><ChevronRight size={16}/>
                    </button>
                  ))}
                  {visibleConnections.length === 0 && chatBookingContacts.length === 0 && <div className="tm-chat-sidebar-empty"><MessageCircle size={26}/><strong>{showArchivedChats ? 'No archived chats' : 'No chats yet'}</strong><span>{showArchivedChats ? 'Archived conversations will appear here.' : 'Search a member above and send a connection request. Chat starts after acceptance.'}</span></div>}
                </div>
              </aside>
              <main className={`tm-chat-main ${selectedConversation ? 'tm-chat-main-mobile-active' : ''}`}>
            {!selectedConversation ? (
              <div className="tm-chat-welcome"><div className="tm-chat-welcome-icon"><MessageCircle size={34}/></div><h2>Your conversations</h2><p>Select a chat from the left, or search for a TimeMate member above to connect.</p></div>
            ) : (
              <div className="tm-chat-window">
                <div className="tm-chat-header">
                  <button
                    className="tm-icon-btn tm-chat-back-mobile"
                    onClick={() => {
                      setSelectedConversation(null);
                      setMessages([]);
                    }}
                  >
                    <ChevronLeft size={20} />
                  </button>

                  <button
                    type="button"
                    className="tm-chat-profile-trigger"
                    onClick={() => openMemberProfile(selectedConversation.other_profile)}
                    aria-label={`View ${selectedConversation.other_profile?.full_name || 'member'} profile`}
                    title="View member profile"
                  >
                    <span className="tm-chat-person-avatar" aria-hidden="true">
                      {selectedConversation.other_profile?.avatar_url ? (
                        <img src={selectedConversation.other_profile.avatar_url} alt="" />
                      ) : (
                        <span>{getInitials(selectedConversation.other_profile?.full_name || 'TimeMate member')}</span>
                      )}
                    </span>
                    <span className="tm-chat-person-details">
                      <strong>{selectedConversation.other_profile?.full_name || 'TimeMate member'}</strong>
                      <small>{selectedConversation.other_profile?.city || 'View member profile'}</small>
                    </span>
                  </button>
                  <span className="tm-chat-private-label">Private chat</span>                  <div className="tm-chat-tools">
                    <button type="button" className="tm-btn tm-btn-secondary tm-btn-small" onClick={() => updateChatPreference('is_pinned', !chatPreferences.is_pinned)}>{chatPreferences.is_pinned ? 'Unpin' : 'Pin'}</button>
                    <button type="button" className="tm-btn tm-btn-secondary tm-btn-small" onClick={() => updateChatPreference('is_muted', !chatPreferences.is_muted)}>{chatPreferences.is_muted ? 'Unmute' : 'Mute'}</button>
                    <button type="button" className="tm-btn tm-btn-secondary tm-btn-small" onClick={() => updateChatPreference('is_archived', !chatPreferences.is_archived)}>{chatPreferences.is_archived ? 'Unarchive' : 'Archive'}</button>
                    <button type="button" className="tm-btn tm-btn-secondary tm-btn-small" onClick={reportChatPartner}>Report</button>
                    <button type="button" className="tm-btn tm-btn-danger tm-btn-small" onClick={blockChatPartner}>Block</button>
                  </div>
                </div>

                <div className="tm-chat-messages">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={
                        message.sender_id === user.id
                          ? 'tm-message tm-message-own'
                          : 'tm-message tm-message-other'
                      }
                      onContextMenu={(event) => {
                        event.preventDefault();
                        setMessageActionTarget(message);
                      }}
                      onTouchStart={() => startMessageLongPress(message)}
                      onTouchEnd={cancelMessageLongPress}
                      onTouchMove={cancelMessageLongPress}
                      onTouchCancel={cancelMessageLongPress}
                      onMouseDown={() => startMessageLongPress(message)}
                      onMouseUp={cancelMessageLongPress}
                      onMouseLeave={cancelMessageLongPress}
                    >
                      {message.forwarded_from_message_id && <div className="tm-message-forwarded-label">↗ Forwarded</div>}
                      {message.reply_to_message_id && <div className="tm-message-reply-preview">↪ Replying to {messages.find((item) => item.id === message.reply_to_message_id)?.message_text || 'an earlier message'}</div>}
                      <p>{message.deleted_for_everyone ? 'This message was deleted.' : message.message_text}</p>
                      {!message.deleted_for_everyone && message.signed_media_url && (
                        message.message_type === 'image' ? <a href={message.signed_media_url} target="_blank" rel="noreferrer"><img className="tm-chat-attachment-image" src={message.signed_media_url} alt={message.media_name || 'Chat image'} loading="lazy"/></a>
                        : message.message_type === 'video' ? <video className="tm-chat-attachment-video" src={message.signed_media_url} controls playsInline preload="metadata"/>
                        : message.message_type === 'voice' ? <audio className="tm-chat-attachment-audio" src={message.signed_media_url} controls preload="none"/>
                        : <a className="tm-chat-attachment-file" href={message.signed_media_url} target="_blank" rel="noreferrer"><Paperclip size={15}/>{message.media_name || 'Download attachment'}</a>
                      )}
                      {/*
                        Reactions are intentionally hidden in the normal chat view.
                        Long-press/right-click a message to open the message action sheet
                        and choose a reaction there.
                      */}
                      <small>
                        {formatDateTime(message.created_at)}
                        {message.edited_at && !message.deleted_for_everyone ? ' · Edited' : ''}
                        {!message.deleted_for_everyone && message.sender_id === user.id && ' · Edited anytime'}
                        {message.sender_id === user.id && (message.receipts || []).some((receipt) => receipt.user_id !== user.id && receipt.read_at) ? ' · Read' : message.sender_id === user.id && (message.receipts || []).some((receipt) => receipt.user_id !== user.id && receipt.delivered_at) ? ' · Delivered' : ''}
                      </small>
                    </div>
                  ))}

                  {messageActionTarget && (
                    <div className="tm-message-action-backdrop" onClick={() => setMessageActionTarget(null)}>
                      <div className="tm-message-action-sheet" onClick={(event) => event.stopPropagation()}>
                        <div className="tm-message-action-grabber" />
                        <div className="tm-message-action-heading">
                          <div>
                            <span className="tm-message-action-eyebrow">MESSAGE ACTIONS</span>
                            <h3>Manage message</h3>
                            <p>Choose what you want to do with this message.</p>
                          </div>
                          <button className="tm-message-action-close" type="button" aria-label="Close" onClick={() => setMessageActionTarget(null)}><X size={19}/></button>
                        </div>
                        <div className="tm-message-action-preview">
                          <span className="tm-message-action-preview-label">SELECTED MESSAGE</span>
                          <p>{messageActionTarget.deleted_for_everyone ? 'This message was deleted.' : messageActionTarget.message_text}</p>
                        </div>
                        {!messageActionTarget.deleted_for_everyone && (
                          <div className="tm-message-action-reactions">
                            <span className="tm-message-action-preview-label">ADD A REACTION</span>
                            <div className="tm-message-action-reaction-options">
                              {['👍','❤️','😂','😮','👏'].map((reaction) => {
                                const mine = (messageActionTarget.reactions || []).some((item) => item.user_id === user.id && item.reaction === reaction);
                                const count = (messageActionTarget.reactions || []).filter((item) => item.reaction === reaction).length;
                                return <button type="button" key={reaction} className={mine ? 'tm-reaction is-active' : 'tm-reaction'} aria-label={'React with ' + reaction} onClick={() => { toggleMessageReaction(messageActionTarget, reaction); setMessageActionTarget(null); }}>{reaction}{count > 0 ? ' ' + count : ''}</button>;
                              })}
                            </div>
                          </div>
                        )}
                        <div className="tm-message-action-list">
                          {messageActionTarget.sender_id === user.id && !messageActionTarget.deleted_for_everyone && (
                            <button type="button" className="tm-message-action-option" onClick={() => handleMessageAction('edit', messageActionTarget)}>
                              <span className="tm-message-action-icon tm-edit-icon"><Pencil size={19}/></span>
                              <span className="tm-message-action-copy"><strong>Edit message</strong><small>Correct a typo or update your text</small></span>
                              <ChevronRight size={18}/>
                            </button>
                          )}
                          <button type="button" className="tm-message-action-option" onClick={() => forwardChatMessage(messageActionTarget)}>
                            <span className="tm-message-action-icon"><Send size={19}/></span>
                            <span className="tm-message-action-copy"><strong>Forward</strong><small>Send this text to a connection</small></span>
                            <ChevronRight size={18}/>
                          </button>
                          <button type="button" className="tm-message-action-option" onClick={() => { setReplyToMessage(messageActionTarget); setMessageActionTarget(null); }}>
                            <span className="tm-message-action-icon"><MessageCircle size={19}/></span>
                            <span className="tm-message-action-copy"><strong>Reply</strong><small>Reply to this message</small></span>
                            <ChevronRight size={18}/>
                          </button>
                          <button type="button" className="tm-message-action-option" onClick={() => handleMessageAction('delete_me', messageActionTarget)}>
                            <span className="tm-message-action-icon tm-hide-icon"><Trash2 size={19}/></span>
                            <span className="tm-message-action-copy"><strong>Delete for me</strong><small>Remove it only from your chat</small></span>
                            <ChevronRight size={18}/>
                          </button>
                          {messageActionTarget.sender_id === user.id && !messageActionTarget.deleted_for_everyone && (
                            <button type="button" className="tm-message-action-option tm-message-action-destructive" onClick={() => handleMessageAction('delete_everyone', messageActionTarget)}>
                              <span className="tm-message-action-icon tm-delete-icon"><Trash size={19}/></span>
                              <span className="tm-message-action-copy"><strong>Delete for everyone</strong><small>Remove your message for both people</small></span>
                              <ChevronRight size={18}/>
                            </button>
                          )}
                        </div>
                        <button className="tm-message-action-cancel" type="button" onClick={() => setMessageActionTarget(null)}>Cancel</button>
                      </div>
                    </div>
                  )}

                  {messages.length === 0 && (
                    <EmptyState
                      icon={MessageCircle}
                      title="Start your conversation"
                      description="Send a message to begin."
                    />
                  )}
                </div>

                {chatTyping && <div className="tm-chat-typing-indicator">{selectedConversation.other_profile?.full_name || 'Member'} is typing…</div>}
                {replyToMessage && <div className="tm-chat-replying"><span>Replying to: {(replyToMessage.message_text || '').slice(0,100)}</span><button type="button" onClick={() => setReplyToMessage(null)}>Cancel</button></div>}
                {messageFile && <div className="tm-chat-file-pending"><span>{messageFile.name}</span><button type="button" onClick={() => { setMessageFile(null); if (messageFileInputRef.current) messageFileInputRef.current.value = ''; }}>Remove</button></div>}
                <form
                  className="tm-chat-input"
                  onSubmit={sendMessage}
                >
                  {voiceRecording ? (
                    <>
                      <button type="button" className="tm-chat-attach-button tm-voice-stop" title="Stop recording" aria-label="Stop recording" onClick={stopVoiceRecording}><Square size={18}/></button>
                      <button type="button" className="tm-chat-attach-button" title="Cancel recording" aria-label="Cancel recording" onClick={cancelVoiceRecording}><X size={18}/></button>
                    </>
                  ) : (
                    <button type="button" className="tm-chat-attach-button" title="Record voice message" aria-label="Record voice message" disabled={Boolean(messageFile)} onClick={startVoiceRecording}><Mic size={19}/></button>
                  )}
                  <label className="tm-chat-attach-button" title="Attach image, video, audio or document">
                    <Paperclip size={19}/>
                    <input ref={messageFileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/webm,audio/ogg,audio/mpeg,application/pdf,text/plain" hidden onChange={(event) => setMessageFile(event.target.files?.[0] || null)}/>
                  </label>
                  <input
                    className="tm-input"
                    type="text"
                    placeholder="Write a message..."
                    value={messageText}
                    onChange={(e) => {
                      setMessageText(e.target.value);
                      updateTypingStatus(Boolean(e.target.value.trim()));
                      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
                      typingTimerRef.current = setTimeout(() => updateTypingStatus(false), 1800);
                    }}
                  />

                  <button
                    type="submit"
                    className="tm-btn tm-btn-primary"
                    disabled={messageSending || voiceRecording || (!messageText.trim() && !messageFile)}
                  >
                    {messageSending ? <span className="tm-chat-send-progress">Sending…</span> : <Send size={18} />}
                  </button>
                </form>
              </div>
            )}
              </main>
            </div>
          </section>
        )}

        {/* =================================
            BECOME A COMPANION
        ================================= */}

        {activeTab === 'apply' && !platformSettings.allow_companion_applications && (
          <section className="tm-content-card"><EmptyState icon={UserPlus} title="Applications are paused" description="TimeMate is not accepting new companion applications right now." /></section>
        )}

        {activeTab === 'apply' && platformSettings.allow_companion_applications && (
          <section className="tm-content-card">
            <div className="tm-section-heading">
              <div>
                <h1>{t('Become a Companion','कम्पैनियन बनें')}</h1>
                <p>
                  Apply to join the TimeMate companion community.
                </p>
              </div>
            </div>

            {companionProfile && (
              <div className="tm-alert tm-alert-info">
                Your current application status:{' '}
                <StatusBadge status={companionProfile.status} />
              </div>
            )}

            <form
              className="tm-form"
              onSubmit={submitApplication}
            >
              <label>Companion Profile Photo</label>
              <div className="tm-profile-photo-section">
                {companionPhotoPath ? (
                  <img
                    src={supabase.storage.from('avatars').getPublicUrl(companionPhotoPath).data.publicUrl}
                    alt="Companion profile preview"
                    className="tm-companion-photo-preview"
                  />
                ) : (
                  <div className="tm-companion-photo-placeholder"><ImageIcon size={28} /><span>No photo uploaded</span></div>
                )}
                <div>
                  <p>Use a clear photo of yourself. JPG, PNG or WEBP, maximum 5 MB.</p>
                  <label className="tm-btn tm-btn-secondary tm-upload-btn">
                    <ImageIcon size={17} />
                    {companionPhotoPath ? 'Change Photo' : 'Upload Photo'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadCompanionPhoto} hidden />
                  </label>
                </div>
              </div>

              <label>About You</label>

              <textarea
                className="tm-input"
                rows="5"
                maxLength="1000"
                placeholder="Introduce yourself and describe the activities you enjoy..."
                value={applicationForm.bio}
                onChange={(e) =>
                  setApplicationForm({
                    ...applicationForm,
                    bio: e.target.value
                  })
                }
                required
              />

              <label>Your City</label>

              <input
                className="tm-input"
                type="text"
                placeholder="Enter your city"
                value={applicationForm.city}
                onChange={(e) =>
                  setApplicationForm({
                    ...applicationForm,
                    city: e.target.value
                  })
                }
                required
              />

              <label>Hourly Rate ({countryCurrency(profile?.country_code || profileForm.countryCode)})</label>

              <input
                className="tm-input"
                type="number"
                min="1"
                placeholder="Enter your hourly rate"
                value={applicationForm.hourlyRate}
                onChange={(e) =>
                  setApplicationForm({
                    ...applicationForm,
                    hourlyRate: e.target.value
                  })
                }
                required
              />

              <label>Activities You Offer</label>

              <div className="tm-checkbox-grid">
                {(platformSettings.activity_categories?.length ? platformSettings.activity_categories : ACTIVITIES).map((activity) => (
                  <label
                    className="tm-checkbox-option"
                    key={activity}
                  >
                    <input
                      type="checkbox"
                      checked={applicationForm.activities.includes(
                        activity
                      )}
                      onChange={(e) => {
                        setApplicationForm((previous) => ({
                          ...previous,
                          activities: e.target.checked
                            ? [...previous.activities, activity]
                            : previous.activities.filter(
                                (item) => item !== activity
                              )
                        }));
                      }}
                    />

                    {activity}
                  </label>
                ))}
              </div>

              <button
                className="tm-btn tm-btn-primary"
                type="submit"
              >
                Submit Application
                <ChevronRight size={18} />
              </button>
            </form>
          </section>
        )}

        {/* =================================
            APPLICATION STATUS
        ================================= */}

        {activeTab === 'application' && (
          <section className="tm-content-card">
            <h1>{t('My Companion Application','मेरा कम्पैनियन आवेदन')}</h1>

            {!companionProfile ? (
              <EmptyState
                icon={ShieldCheck}
                title="No application submitted"
                description="Apply to become a TimeMate companion."
              />
            ) : (
              <div className="tm-application-details">
                <div className="tm-application-status">
                  <ShieldCheck size={35} />

                  <div>
                    <h2>
                      {String(companionProfile.status || 'pending')
                        .replaceAll('_', ' ')
                        .replace(/^\w/, (letter) => letter.toUpperCase())}
                    </h2>

                    <p>
                      Your application status is shown here.
                    </p>
                  </div>

                  <StatusBadge
                    status={companionProfile.status}
                  />
                </div>

                {companionProfile.profile_photo_path && (
                  <div className="tm-companion-status-photo-wrap">
                    <img
                      src={supabase.storage.from('avatars').getPublicUrl(companionProfile.profile_photo_path).data.publicUrl}
                      alt="Your companion profile"
                      className="tm-companion-photo-preview"
                    />
                  </div>
                )}

                <div className="tm-detail-row">
                  <strong>City</strong>
                  <span>{companionProfile.city}</span>
                </div>

                <div className="tm-detail-row">
                  <strong>Hourly Rate</strong>
                  <span>
                    {formatCurrency(
                      companionProfile.hourly_rate
                    )}
                  </span>
                </div>

                <div className="tm-detail-row">
                  <strong>About</strong>
                  <span>{companionProfile.bio}</span>
                </div>

                <div className="tm-detail-row">
                  <strong>Activities</strong>
                  <span>
                    {(companionProfile.activities || []).join(', ')}
                  </span>
                </div>

                <div className="tm-detail-row">
                  <strong>Submitted</strong>
                  <span>
                    {formatDate(companionProfile.created_at)}
                  </span>
                </div>

                <div className="tm-verification-panel">
                  <div className="tm-verification-heading">
                    <ShieldCheck size={22} />
                    <div><h3>Identity Verification</h3><p>Your document is private and visible only to you and the authorized Owner.</p></div>
                    <StatusBadge status={companionProfile.verification_status || 'unverified'} />
                  </div>
                  {myVerification && (
                    <p className="tm-verification-note">Latest submission: <strong>{myVerification.status}</strong> · {formatDate(myVerification.submitted_at)}</p>
                  )}
                  {companionProfile.verification_status !== 'verified' && myVerification?.status !== 'pending' && (
                    <div className="tm-verification-upload">
                      <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => setVerificationFile(event.target.files?.[0] || null)} />
                      <small>Accepted: JPG, PNG, WEBP or PDF · Maximum 10 MB</small>
                      <button className="tm-btn tm-btn-primary" type="button" onClick={submitCompanionVerification} disabled={!verificationFile}>Submit for Verification</button>
                    </div>
                  )}
                  {myVerification?.status === 'pending' && <p className="tm-verification-note">Your document is under Owner review. You can submit another document after this review is complete.</p>}
                  {companionProfile.verification_status === 'verified' && <p className="tm-verification-success">Your identity has been verified by TimeMate.</p>}
                  {companionProfile.verification_status === 'rejected' && <p className="tm-verification-note">Your last verification was rejected. Please submit a clear, valid document again.</p>}
                </div>

                <button
                  className="tm-btn tm-btn-secondary"
                  onClick={() => setActiveTab('apply')}
                >
                  Edit Application
                </button>

                <button
                  className="tm-btn tm-btn-danger"
                  onClick={deleteMyApplication}
                >
                  Delete My Application
                </button>

                <button
                  className="tm-btn tm-btn-secondary"
                  onClick={toggleAvailability}
                >
                  {companionProfile.is_available
                    ? 'Set Unavailable'
                    : 'Set Available'}
                </button>
              </div>
            )}
          </section>
        )}

        {/* =================================
            PROFILE PAGE
        ================================= */}

        {activeTab === 'profile' && (
          <section className="tm-content-card">
            <div className="tm-section-heading">
              <div>
                <h1>{t('My Profile','मेरी प्रोफ़ाइल')}</h1>
                <p>Manage your personal information.</p>
              </div>
            </div>

            <div className="tm-profile-photo-section">
              <button
                type="button"
                className="tm-profile-avatar-edit-trigger"
                onClick={() => setShowProfilePhotoViewer(true)}
                aria-label="View profile photo"
                title="View profile photo"
              >
                <Avatar
                  name={displayName}
                  image={profile?.avatar_url}
                  size="large"
                />
              </button>

              <div className="tm-profile-photo-details">
                <h3>{displayName}</h3>
                <p>{user.email}</p>
                <span className="tm-profile-photo-tip">Tap your photo to view it. Edit option appears after opening.</span>
              </div>
            </div>

            <input
              ref={profilePhotoInputRef}
              className="tm-hidden-photo-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={uploadProfilePhoto}
              hidden
            />

            {showProfilePhotoViewer && (
              <div className="tm-photo-viewer-backdrop" role="dialog" aria-modal="true" aria-label="Profile photo">
                <div className="tm-photo-viewer">
                  <div className="tm-photo-viewer-heading">
                    <div><h3>Profile Photo</h3><p>Your TimeMate display picture</p></div>
                    <button type="button" className="tm-photo-viewer-close" onClick={() => setShowProfilePhotoViewer(false)} aria-label="Close photo"><X size={20} /></button>
                  </div>
                  <div className="tm-photo-viewer-image">
                    {profile?.avatar_url
                      ? <img src={profile.avatar_url} alt={displayName + ' profile photo'} />
                      : <Avatar name={displayName} size="large" />}
                  </div>
                  <button type="button" className="tm-btn tm-btn-primary tm-photo-viewer-edit" onClick={() => { setShowProfilePhotoViewer(false); profilePhotoInputRef.current?.click(); }}>
                    <ImageIcon size={17} /> Edit photo
                  </button>
                </div>
              </div>
            )}

            {profilePhotoDraft && (
              <div className="tm-photo-editor" role="dialog" aria-modal="true" aria-label="Edit profile photo">
                <div className="tm-photo-editor-heading"><div><h3>Edit Profile Photo</h3><p>Crop to a square, zoom in or out, and apply a filter.</p></div><button type="button" className="tm-text-btn" onClick={closeProfilePhotoEditor} disabled={profilePhotoSaving}><X size={20} /></button></div>
                <div className="tm-photo-editor-preview" onPointerDown={startProfilePhotoDrag} onPointerMove={moveProfilePhoto} onPointerUp={() => { photoDragRef.current = null; }} onPointerCancel={() => { photoDragRef.current = null; }} title="Drag photo up, down, left or right">
                  <img src={profilePhotoDraft.previewUrl} alt="Profile photo preview" draggable="false" style={{ filter: ({none:'none',warm:'sepia(0.22) saturate(1.2)',cool:'saturate(0.85) hue-rotate(12deg)',mono:'grayscale(1)',vintage:'sepia(0.45) contrast(1.08)',bright:'brightness(1.15) saturate(1.08)',soft:'brightness(1.06) contrast(0.9) saturate(0.9)'}[profilePhotoFilter]), transform: 'translate(' + profilePhotoOffset.x + 'px, ' + profilePhotoOffset.y + 'px) scale(' + profilePhotoZoom + ')' }} />
                </div>
                <small className="tm-photo-editor-hint">Photo ko preview ke andar ungli se pakadkar upar, niche, daye ya baye move karein.</small>
                <div className="tm-photo-position-controls" aria-label="Photo position controls">
                  <button type="button" onClick={() => nudgeProfilePhoto(0,-12)} aria-label="Move photo up">↑</button>
                  <div><button type="button" onClick={() => nudgeProfilePhoto(-12,0)} aria-label="Move photo left">←</button><button type="button" onClick={() => setProfilePhotoOffset({x:0,y:0})}>Center</button><button type="button" onClick={() => nudgeProfilePhoto(12,0)} aria-label="Move photo right">→</button></div>
                  <button type="button" onClick={() => nudgeProfilePhoto(0,12)} aria-label="Move photo down">↓</button>
                </div>
                <label>Photo Size / Zoom: {Math.round(profilePhotoZoom * 100)}%</label>
                <input className="tm-input" type="range" min="1" max="2.5" step="0.05" value={profilePhotoZoom} onChange={(e) => changeProfilePhotoZoom(Number(e.target.value))} />
                <div className="tm-photo-editor-actions"><button type="button" className="tm-btn tm-btn-secondary" onClick={() => { setProfilePhotoZoom(1); setProfilePhotoOffset({x:0,y:0}); setProfilePhotoFilter('none'); }}>Reset Photo</button></div>
                <label>Photo Filters</label>
                <div className="tm-photo-filter-grid">{[['none','Original'],['warm','Warm'],['cool','Cool'],['mono','Black & White'],['vintage','Vintage'],['bright','Bright'],['soft','Soft']].map(([value,label]) => <button key={value} type="button" className={'tm-photo-filter-btn' + (profilePhotoFilter === value ? ' is-active' : '')} onClick={() => setProfilePhotoFilter(value)}>{label}</button>)}</div>
                <div className="tm-photo-editor-actions"><button type="button" className="tm-btn tm-btn-secondary" onClick={closeProfilePhotoEditor} disabled={profilePhotoSaving}>Cancel</button><button type="button" className="tm-btn tm-btn-primary" onClick={saveEditedProfilePhoto} disabled={profilePhotoSaving}>{profilePhotoSaving ? 'Saving...' : 'Save Profile Photo'}</button></div>
              </div>
            )}

            <form className="tm-form" onSubmit={saveAccountEmail}>
              <label>Email Address (Optional)</label>
              <input
                className="tm-input"
                type="email"
                name="optionalEmail"
                defaultValue={user.email || ''}
                placeholder="you@example.com"
                autoComplete="email"
              />
              <small className="tm-form-hint">
                {user.email_confirmed_at
                  ? 'Your email address is verified.'
                  : user.email
                    ? 'Your email is not verified yet. You can resend verification by submitting it again.'
                    : 'Email is optional. Add it now or later and verify it from your inbox.'}
              </small>
              <button className="tm-btn tm-btn-secondary" type="submit" disabled={loading}>
                {loading ? 'Please wait...' : user.email_confirmed_at ? 'Update Email' : 'Add / Verify Email'}
              </button>
            </form>

            <form className="tm-form" onSubmit={saveProfile}>
              <label>Full Name</label>

              <input
                className="tm-input"
                type="text"
                value={profileForm.fullName}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    fullName: e.target.value
                  })
                }
                required
              />

              <label>Date of Birth</label>

              <input
                className="tm-input"
                type="date"
                value={profileForm.dateOfBirth}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    dateOfBirth: e.target.value
                  })
                }
              />

              <label>Account Mode</label>
              <select className="tm-input" value={profileForm.accountMode} onChange={(e) => setProfileForm({ ...profileForm, accountMode: e.target.value })} required>
                <option value="customer">Customer — Find and book companions</option>
                <option value="companion">Companion — Offer your time and services</option>
                <option value="both">Both — Use both experiences</option>
              </select>
              <small className="tm-form-hint">You can change this choice anytime. Companion features remain subject to verification and approval.</small>

              <label>Gender</label>
              <select className="tm-input" value={profileForm.gender} onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}>
                <option value="">Select your gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
                <option value="Prefer not to say">Prefer not to say</option>
              </select>

              <label>Country</label>
              {countryOptions(profileForm.countryCode, (e) => { const countryCode = e.target.value; setProfileForm((current) => ({ ...current, countryCode, timezone: countryTimezone(countryCode) || '' })); })}
              <label>Time Zone</label>
              <select className="tm-input" value={profileForm.timezone || ''} onChange={(e) => setProfileForm({ ...profileForm, timezone: e.target.value })} required>
                <option value="">Select your city time zone</option>
                {(COUNTRY_BY_CODE[profileForm.countryCode]?.timezones || []).map((zone) => <option key={zone} value={zone}>{zone}</option>)}
              </select>
              <small className="tm-muted">Select the time zone for your city. This is used to display booking times correctly.</small>

              <label>State / Region</label>
              <input className="tm-input" type="text" value={profileForm.region} onChange={(e) => setProfileForm({ ...profileForm, region: e.target.value })} placeholder="State / Province / Region" />

              <label>City</label>

              <input
                className="tm-input"
                type="text"
                value={profileForm.city}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    city: e.target.value
                  })
                }
              />

              <button
                className="tm-btn tm-btn-primary"
                type="submit"
              >
                Save Profile
              </button>
            </form>

            {sharedMusicNotice && sharedMusicUrl && (
              <div className="tm-music-share-panel" role="status">
                <div className="tm-music-share-copy">
                  <strong><Music size={17} /> Music received from another app</strong>
                  <p>{sharedMusicNotice}</p>
                  {sharedMusicTitle && <small>{sharedMusicTitle}</small>}
                </div>
                <button className="tm-btn tm-btn-primary tm-btn-small" type="button" onClick={() => { setProfileSongTitle(sharedMusicTitle); setProfileSongUrl(sharedMusicUrl); setSuccess('Shared music added to your profile song draft.'); }}>Use for profile song</button>
                <button className="tm-text-btn" type="button" onClick={() => { setSharedMusicNotice(''); setSharedMusicUrl(''); setSharedMusicTitle(''); }}>Dismiss</button>
              </div>
            )}

            <form className="tm-form tm-profile-song-form" onSubmit={saveProfileSong}>
              <div className="tm-section-heading">
                <div>
                  <h2>{t('Profile Song','प्रोफ़ाइल गीत')}</h2>
                  <p>Add a song link that represents you. It will be saved with your social profile.</p>
                </div>
              </div>

              <label>Song Title</label>
              <input
                className="tm-input"
                type="text"
                maxLength={120}
                placeholder="Enter song name"
                value={profileSongTitle}
                onChange={(event) => setProfileSongTitle(event.target.value)}
              />

              <label>Song Link (HTTPS)</label>
              <input
                className="tm-input"
                type="url"
                maxLength={2048}
                placeholder="YouTube, Instagram, Facebook or direct HTTPS song link"
                value={profileSongUrl}
                onChange={(event) => setProfileSongUrl(event.target.value)}
              />

              <label>Or Upload Music From Your Device (maximum 15 MB)</label>
              <input className="tm-input" type="file" accept="audio/*" onChange={(event) => setProfileSongAudioFile(event.target.files?.[0] || null)} />
              {profileSongAudioFile && <small>Selected: {profileSongAudioFile.name}</small>}
              {profileSongAudioPath && (
                <audio className="tm-profile-song-player" controls preload="none" src={supabase.storage.from('timemate-social-media').getPublicUrl(profileSongAudioPath).data.publicUrl}>
                  Your browser does not support audio playback.
                </audio>
              )}
              {profileSongUrl && (
                <a className="tm-btn tm-btn-secondary" href={profileSongUrl} target="_blank" rel="noopener noreferrer">
                  <Music size={16} /> Open Song Link
                </a>
              )}

              <button className="tm-btn tm-btn-primary" type="submit" disabled={profileSongLoading}>
                {profileSongLoading ? 'Saving...' : 'Save Profile Song'}
              </button>
            </form>
          </section>
        )}

        {/* =================================
            PERSONAL SETTINGS
        ================================= */}
        {activeTab === 'settings' && (
          <>
          <details className="tm-settings-accordion">
            <summary><span className="tm-settings-accordion-icon">👤</span><span><strong>Profile Information & Account</strong><small>Login details and password</small></span><span className="tm-settings-chevron">⌄</span></summary>
          <ProfileAccountSettings
            user={user}
            profile={profile}
            onEditProfile={() => setActiveTab('profile')}
            onError={setError}
            onSuccess={setSuccess}
            t={t}
            getErrorMessage={getErrorMessage}
          />
          </details>

          <section className="tm-content-card tm-personal-settings-page">
            <div className="tm-section-heading">
              <div>
                <h1><Settings size={23} /> Personal Settings</h1>
                <p>Manage your TimeMate account experience and display preferences. These choices are saved on this device.</p>
              </div>
            </div>


            <details className="tm-settings-accordion">
              <summary><span className="tm-settings-accordion-icon">🌐</span><span><strong>App Language</strong><small>Tap to view or manage</small></span><span className="tm-settings-chevron">⌄</span></summary>
              <section className="tm-personal-settings-group tm-language-settings">
              <h2>{t('App Language','ऐप की भाषा')}</h2>
              <p>{t('Choose your language. The selection applies across TimeMate and is saved to your account.','अपनी भाषा चुनें। यह चयन पूरे TimeMate ऐप पर लागू होगा और आपके खाते में सेव रहेगा।')}</p>
              <label htmlFor="timemate-language-select">{t('Language','भाषा')}</label>
              <select id="timemate-language-select" className="tm-input" value={uiLanguage} onChange={(event) => setAppLanguage(event.target.value)}>
                {APP_LANGUAGES.map((language) => <option key={language.code} value={language.code}>{language.label}</option>)}
              </select>
              <p className="tm-muted-note" role="status">
                {uiLanguage === 'hi'
                  ? 'हिन्दी और English के अनुवाद उपलब्ध हैं। अन्य भाषाओं में अभी English fallback दिखाई देगा।'
                  : uiLanguage === 'en'
                    ? 'Reviewed translations are currently available in English and Hindi. Other language choices are saved, with English shown until their translation packs are reviewed and added.'
                    : 'Your language preference is saved. This interface currently falls back to English until a reviewed translation pack for this language is added.'}
              </p>
            </section></details>
            <details className="tm-settings-accordion">
              <summary><span className="tm-settings-accordion-icon">👤</span><span><strong>Account & Website Activity</strong><small>Tap to view or manage</small></span><span className="tm-settings-chevron">⌄</span></summary>
              <section className="tm-personal-settings-group">
              <h2>Account & Website Activity</h2>
              <p>Update your personal details, profile photo and profile song from your profile page.</p>
              <button className="tm-btn tm-btn-secondary" type="button" onClick={() => setActiveTab('profile')}>
                <User size={17} /> Open My Profile
              </button>
              <div className="tm-personal-activity-note">
                <ShieldCheck size={18} />
                <span>Your bookings, messages and account activity remain protected by your TimeMate account permissions.</span>
              </div>
            </section></details>

            <details className="tm-settings-accordion">
              <summary><span className="tm-settings-accordion-icon">🎧</span><span><strong>Support Center</strong><small>Tap to view or manage</small></span><span className="tm-settings-chevron">⌄</span></summary>
              <section className="tm-personal-settings-group tm-member-support">
              <h2>{t('Support Center','सहायता केंद्र')}</h2>
              <p>Send a request to the TimeMate team and track replies from the Owner.</p>
              <form className="tm-member-support-form" onSubmit={submitSupportTicket}>
                <label>Subject</label>
                <input className="tm-input" maxLength="150" required minLength="3" placeholder="How can we help?" value={supportForm.subject} onChange={event => setSupportForm(current => ({...current,subject:event.target.value}))}/>
                <label>Category</label>
                <select className="tm-input" value={supportForm.category} onChange={event => setSupportForm(current => ({...current,category:event.target.value}))}>
                  <option value="general">General</option><option value="account">Account</option><option value="booking">Booking</option><option value="payment">Payment</option><option value="safety">Safety</option><option value="technical">Technical issue</option>
                </select>
                <label>Message</label>
                <textarea className="tm-input" rows="4" maxLength="5000" minLength="10" required placeholder="Describe your issue or question…" value={supportForm.message} onChange={event => setSupportForm(current => ({...current,message:event.target.value}))}/>
                <button className="tm-btn tm-btn-primary" type="submit" disabled={supportSubmitting}>{supportSubmitting ? 'Submitting…' : 'Submit Support Ticket'}</button>
              </form>
              <h3 className="tm-member-support-history-title">My Support Requests</h3>
              {mySupportTickets.length === 0 ? <p className="tm-owner-empty">You have not submitted any support tickets yet.</p> : mySupportTickets.map(ticket => (
                <article className="tm-member-ticket" key={ticket.id}>
                  <div><strong>{ticket.subject}</strong><StatusBadge status={ticket.status}/></div>
                  <small>{ticket.category} · {formatDate(ticket.created_at)} · Priority: {ticket.priority}</small>
                  <p>{ticket.message}</p>
                  {ticket.admin_reply && <div className="tm-support-admin-reply"><strong>TimeMate Owner reply</strong><p>{ticket.admin_reply}</p></div>}
                </article>
              ))}
            </section></details>

            <details className="tm-settings-accordion">
              <summary><span className="tm-settings-accordion-icon">🛡️</span><span><strong>Safety & Report a Concern</strong><small>Tap to view or manage</small></span><span className="tm-settings-chevron">⌄</span></summary>
              <section className="tm-personal-settings-group tm-member-support">
              <h2>{t('Safety & Report a Concern','सुरक्षा और शिकायत')}</h2>
              <p>Report unsafe behaviour or a concern about a companion. Share factual details; urgent danger should be reported to local emergency services.</p>
              <form className="tm-member-support-form" onSubmit={submitSafetyReport}>
                <label>Companion to report</label>
                <select className="tm-input" required value={safetyForm.companionId} onChange={event => setSafetyForm(current => ({...current,companionId:event.target.value}))}>
                  <option value="">Select a companion</option>
                  {companions.filter(item => item.user_id !== user?.id).map(item => (
                    <option key={item.id} value={item.id}>{item.profiles?.full_name || item.full_name || 'TimeMate companion'}{item.city ? ' · '+item.city : ''}</option>
                  ))}
                </select>
                <label>Concern type</label>
                <select className="tm-input" value={safetyForm.category} onChange={event => setSafetyForm(current => ({...current,category:event.target.value}))}>
                  <option value="harassment">Harassment</option><option value="fake_profile">Fake profile</option><option value="unsafe_behavior">Unsafe behaviour</option><option value="scam_or_fraud">Scam or fraud</option><option value="inappropriate_content">Inappropriate content</option><option value="other">Other</option>
                </select>
                <label>Describe what happened</label>
                <textarea className="tm-input" rows="4" minLength="10" maxLength="5000" required value={safetyForm.description} onChange={event => setSafetyForm(current => ({...current,description:event.target.value}))} placeholder="Include relevant details, dates or booking context. Avoid sharing passwords or payment credentials."/>
                <button className="tm-btn tm-btn-primary" type="submit" disabled={safetySubmitting || companions.length === 0}>{safetySubmitting ? 'Submitting report…' : 'Submit Safety Report'}</button>
              </form>
              <h3 className="tm-member-support-history-title">My Safety Reports</h3>
              {mySafetyReports.length === 0 ? <p className="tm-owner-empty">You have not submitted any safety reports.</p> : mySafetyReports.map(report => (
                <article className="tm-member-ticket" key={report.id}>
                  <div><strong>{report.category.replaceAll('_',' ')}</strong><StatusBadge status={report.status}/></div>
                  <small>{formatDate(report.created_at)} · Priority: {report.priority}</small>
                  <p>{report.description}</p>
                  {report.admin_note && <div className="tm-support-admin-reply"><strong>Owner update</strong><p>{report.admin_note}</p></div>}
                </article>
              ))}
            </section></details>

            <details className="tm-settings-accordion">
              <summary><span className="tm-settings-accordion-icon">🎨</span><span><strong>Display Settings</strong><small>Tap to view or manage</small></span><span className="tm-settings-chevron">⌄</span></summary>
              <section className="tm-personal-settings-group">
              <h2>{t('Display Settings','डिस्प्ले सेटिंग्स')}</h2>
              <label>Website Theme</label>
              <select className="tm-input" value={personalDisplay.theme} onChange={(event) => updatePersonalDisplay('theme', event.target.value)}>
                <option value="system">Use device setting</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>

              <label>Accent Colour</label>
              <div className="tm-display-color-control">
                <input type="color" aria-label="Choose accent colour" value={personalDisplay.accent} onChange={(event) => updatePersonalDisplay('accent', event.target.value)} />
                <span>{personalDisplay.accent}</span>
              </div>

              <label>Font Size</label>
              <select className="tm-input" value={personalDisplay.fontSize} onChange={(event) => updatePersonalDisplay('fontSize', event.target.value)}>
                <option value="small">Small</option>
                <option value="medium">Medium</option>
                <option value="large">Large</option>
              </select>

              <label>Layout Spacing</label>
              <select className="tm-input" value={personalDisplay.density} onChange={(event) => updatePersonalDisplay('density', event.target.value)}>
                <option value="comfortable">Comfortable</option>
                <option value="compact">Compact</option>
              </select>
              <p className="tm-display-settings-note">Display preferences apply across the TimeMate website on this device. They do not change other members' settings.</p>
              <button className="tm-btn tm-btn-secondary" type="button" onClick={() => setPersonalDisplay({ theme: 'dark', accent: '#18aab4', fontSize: 'medium', density: 'comfortable' })}>
                Reset Display Settings
              </button>
            </section></details>
          </section>
          </>
        )}

        {/* =================================
            OWNER / SUPER ADMIN CONTROL CENTER
        ================================= */}
        {activeTab === 'my-work' && isStaff && (
          <section className="tm-owner-dashboard tm-staff-workspace">
            <div className="tm-owner-topbar"><div><span className="tm-owner-eyebrow">TIMEMATE · AUTHORIZED STAFF</span><h1>Staff Workspace</h1><p>Your dashboard shows only the departments assigned by the Owner.</p></div><span className="tm-owner-secure"><ShieldCheck size={15}/> Restricted access</span></div>
            <div className="tm-owner-layout">
              <aside className="tm-owner-sidebar"><div className="tm-owner-side-label">MY AUTHORIZED SECTIONS</div>
                {[
                  ['overview','Overview','overview.view'],['analytics','Analytics','analytics.view'],['activity','Live Activity','activity.view'],
                  ['reports','Reports','reports.view'],['users','Users','users.view','users.manage'],['companions','Companions','companions.view','companions.manage'],
                  ['bookings','Bookings','bookings.view','bookings.manage'],['chats','Chats','chats.view','chats.manage'],
                  ['finance','Finance','finance.view','finance.manage'],['payouts','Payouts','payouts.view','payouts.manage'],
                  ['countries','Countries','countries.view','countries.manage'],['activities','Activities','activities.view','activities.manage'],
                  ['safety','Safety','safety.view','safety.manage'],['support','Support','support.view','support.manage'],
                  ['settings','Settings','settings.view','settings.manage'],['work','My Work','work.view','work.manage']
                ].filter(item=>item.slice(2).some(key=>staffPermissions.includes(key))).map(([id,label])=><button key={id} className={staffSection===id?'tm-owner-side-link active':'tm-owner-side-link'} onClick={()=>setStaffSection(id)}><span className="tm-owner-side-dot"/><span>{label}</span></button>)}
                <div className="tm-owner-side-note"><ShieldCheck size={17}/><strong>Owner controlled access</strong><span>Your access is limited to the permissions assigned to your account.</span></div>
              </aside>
              <div className="tm-owner-content">
                <article className="tm-owner-panel">
                  <div className="tm-owner-panel-heading"><div><h2>{({overview:'Overview',analytics:'Analytics',activity:'Live Activity',reports:'Reports',users:'Users',companions:'Companions',bookings:'Bookings',chats:'Chats',finance:'Finance',payouts:'Payouts',countries:'Countries & Currencies',activities:'Activities',safety:'Safety & Verification',support:'Support',settings:'Platform Settings',work:'Work Management'})[staffSection] || 'Authorized Section'}</h2><p>Read access and available controls follow your Owner-assigned permissions.</p></div><button type="button" onClick={()=>loadStaffSection(staffSection)} disabled={staffSectionLoading}>Refresh</button></div>
                  {staffSectionLoading ? <p className="tm-owner-empty">Loading authorized data…</p> : staffSection==='countries' && staffSectionData.length ? (() => { const row=staffSectionData[0]; const enabledCodes=Array.isArray(row.settings?.enabled_countries) ? row.settings.enabled_countries : []; const enabledCountries=GLOBAL_COUNTRIES.filter(country=>enabledCodes.includes(country.code)); return <section className="tm-staff-countries-view"><div className="tm-staff-country-stats"><div><strong>{enabledCountries.length}</strong><span>Enabled countries</span></div><div><strong>{GLOBAL_COUNTRIES.find(country=>country.code===row.settings?.default_country)?.name || 'India'}</strong><span>Default country</span></div><div><strong>{row.settings?.default_currency || 'INR'}</strong><span>Default currency</span></div></div><div className="tm-staff-country-list-heading"><h3>Available countries</h3><span>{enabledCountries.length} locations</span></div><div className="tm-staff-country-grid">{enabledCountries.map(country=><div className="tm-staff-country-chip" key={country.code}><strong>{country.code}</strong><span>{country.name}</span><small>{country.currency}</small></div>)}</div>{staffPermissions.includes('countries.manage') && <div className="tm-owner-row-actions"><button type="button" onClick={()=>performStaffSectionAction(row)}>Update countries</button></div>}</section>; })() : ['activities','settings'].includes(staffSection) && staffSectionData.length ? (() => { const row=staffSectionData[0]; const settings=row.settings || {}; const entries=staffSection==='activities' ? (settings.activity_categories || []).map((value,index)=>[String(index+1),value]) : Object.entries(settings).filter(([key])=>!['enabled_countries','activity_categories'].includes(key)); return <section className="tm-staff-settings-view"><div className="tm-staff-country-grid">{entries.map(([key,value])=><div className="tm-staff-country-chip" key={key}><strong>{String(key).replaceAll('_',' ')}</strong><span>{Array.isArray(value) ? value.join(', ') : typeof value==='boolean' ? (value?'Enabled':'Disabled') : String(value ?? '—')}</span></div>)}</div>{staffPermissions.includes(staffSection==='activities'?'activities.manage':'settings.manage') && <div className="tm-owner-row-actions"><button type="button" onClick={()=>performStaffSectionAction(row)}>Edit {staffSection==='activities'?'activities':'settings'}</button></div>}</section>; })() : staffSectionData.length ? <div className="tm-owner-table-wrap"><table><thead><tr>{Object.keys(staffSectionData[0]).map(key=><th key={key}>{key.replaceAll('_',' ')}</th>)}<th>Actions</th></tr></thead><tbody>{staffSectionData.map((row,index)=><tr key={row.id || index}>{Object.keys(staffSectionData[0]).map(key=><td key={key}>{typeof row[key]==='object' ? JSON.stringify(row[key]) : String(row[key] ?? '—')}</td>)}<td><div className="tm-owner-row-actions">
                    {staffSection==='users' && staffPermissions.includes('users.manage') && <button type="button" disabled={row.id===user?.id} onClick={()=>performStaffSectionAction(row)}>{row.is_active===false?'Enable':'Disable'}</button>}
                    {staffSection==='companions' && staffPermissions.includes('companions.manage') && (row.status==='pending' ? <><button type="button" onClick={()=>performStaffSectionAction(row,'approved')}>Approve</button><button type="button" onClick={()=>performStaffSectionAction(row,'rejected')}>Reject</button></> : row.status==='approved' ? <button type="button" onClick={()=>performStaffSectionAction(row,'suspended')}>Suspend</button> : row.status==='suspended' || row.status==='rejected' ? <button type="button" onClick={()=>performStaffSectionAction(row,'approved')}>Re-review / Approve</button> : <span className="tm-display-settings-note">No action available</span>)}
                    {staffSection==='bookings' && staffPermissions.includes('bookings.manage') && (row.status==='pending' ? <><button type="button" onClick={()=>performStaffSectionAction(row,'confirmed')}>Confirm</button><button type="button" onClick={()=>performStaffSectionAction(row,'rejected')}>Reject</button><button type="button" onClick={()=>performStaffSectionAction(row,'cancelled')}>Cancel</button></> : row.status==='confirmed' ? <><button type="button" onClick={()=>performStaffSectionAction(row,'completed')}>Complete</button><button type="button" onClick={()=>performStaffSectionAction(row,'cancelled')}>Cancel</button></> : <span className="tm-display-settings-note">No further booking actions</span>)}
                    {staffSection==='support' && staffPermissions.includes('support.manage') && <><button type="button" onClick={()=>performStaffSectionAction(row,'in_progress')}>Reply</button><button type="button" onClick={()=>performStaffSectionAction(row,'resolved')}>Resolve</button></>}
                    {staffSection==='safety' && staffPermissions.includes('safety.manage') && <><button type="button" onClick={()=>performStaffSectionAction(row,'investigating')}>Investigate</button><button type="button" onClick={()=>performStaffSectionAction(row,'resolved')}>Resolve</button></>}
                    {staffSection==='countries' && staffPermissions.includes('countries.manage') && <button type="button" onClick={()=>performStaffSectionAction(row)}>Update countries</button>}
                    {staffSection==='activities' && staffPermissions.includes('activities.manage') && <button type="button" onClick={()=>performStaffSectionAction(row)}>Update activities</button>}
                    {staffSection==='settings' && staffPermissions.includes('settings.manage') && <button type="button" onClick={()=>performStaffSectionAction(row)}>Update setting</button>}
                    {!['users','companions','bookings','support','safety','countries','activities','settings'].includes(staffSection) && <span className="tm-display-settings-note">View only · financial transfers remain Owner-only</span>}
                  </div></td></tr>)}</tbody></table></div> : <p className="tm-owner-empty">{['reports','safety','support'].includes(staffSection) ? 'No reports or requests have been submitted yet. New records will appear here automatically.' : 'No records are available in this section yet.'}</p>}
                </article>
                {staffSection==='work' && <div className="tm-owner-panel"><div className="tm-owner-panel-heading"><div><h2>Assigned Tasks</h2><p>Only tasks assigned to your account are shown here.</p></div><span className="tm-owner-count">{myAdminTasks.length} tasks</span></div>
                  {myAdminTasks.length===0 ? <p className="tm-owner-empty">No tasks assigned to you yet.</p> : myAdminTasks.map(task=><article className="tm-support-ticket" key={task.id}><div className="tm-owner-panel-heading"><div><h3>{task.title}</h3><p>{task.department} · {task.priority.toUpperCase()}</p></div><StatusBadge status={task.status}/></div><p>{task.description || 'No additional instructions.'}</p><small>Deadline: {task.due_at ? formatDateTime(task.due_at) : 'Not set'} · Progress: {task.progress_percent}%</small>{staffCanManageWork && <div className="tm-owner-row-actions"><button type="button" disabled={['completed','cancelled'].includes(task.status)} onClick={()=>updateMyAdminTask(task,'in_progress')}>Start / Continue</button><button type="button" disabled={['completed','cancelled'].includes(task.status)} onClick={()=>updateMyAdminTask(task,'blocked')}>Mark Blocked</button><button type="button" disabled={['completed','cancelled'].includes(task.status)} onClick={()=>updateMyAdminTask(task,'completed')}>Complete</button></div>}</article>)}
                </div>}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'admin' && (
          <section className="tm-owner-dashboard">
            {!isAdmin ? (
              <EmptyState
                icon={ShieldCheck}
                title="Owner access required"
                description="This control center is restricted to your authorized Founder account."
              />
            ) : (
              <>
                <div className="tm-owner-topbar">
                  <div>
                    <span className="tm-owner-eyebrow">TIMEMATE · FOUNDER CONTROL CENTER</span>
                    <h1>Owner Dashboard</h1>
                    <p>Manage your platform, review activity and control your business from one place.</p>
                  </div>
                  <div className="tm-owner-top-actions">
                    <span className="tm-owner-secure"><ShieldCheck size={15}/> Owner access</span>
                    <button className="tm-btn tm-btn-secondary" onClick={loadAdminData} disabled={dataLoading}>
                      <Activity size={16}/> {dataLoading ? 'Refreshing…' : 'Refresh data'}
                    </button>
                  </div>
                </div>

                <div className="tm-owner-layout">
                  <aside className="tm-owner-sidebar">
                    <div className="tm-owner-side-label">BUSINESS MANAGEMENT</div>
                    {[
                      ['overview','Overview',Home],
                      ['analytics','Analytics',Activity],
                      ['activity','Live Activity',Activity],
                      ['reports','Reports & Security',ShieldCheck],
                      ['quickactions','Quick Actions',Star],
                      ['staff','Staff & Permissions',Users],
                      ['work','Work Management',Check],
                      ['users','Users',User],
                      ['companions','Companions',UserPlus],
                      ['bookings','Bookings',CalendarDays],
                      ['finance','Revenue & Finance',Wallet],
                      ['payouts','Payouts',Wallet],
                      ['countries','Countries & Currencies',Compass],
                      ['activities','Activities & Categories',Star],
                      ['safety','Safety & Verification',ShieldCheck],
                      ['support','Support Center',MessageCircle],
                      ['scaling','Capacity & Scaling',Activity],
                      ['settings','Platform Settings',Settings]
                    ].map(([id,label,Icon]) => (
                      <button key={id} aria-current={ownerSection === id ? 'page' : undefined} className={ownerSection === id ? 'tm-owner-side-link active' : 'tm-owner-side-link'} onClick={() => setOwnerSection(id)}>
                        <Icon size={16} strokeWidth={2.2} />
                        <span>{label}</span>
                        {ownerSection === id && <span className="tm-owner-nav-current">OPEN</span>}
                      </button>
                    ))}
                    <div className="tm-owner-side-note">
                      <ShieldCheck size={17}/>
                      <strong>Founder controls</strong>
                      <span>Financial controls are available to the Owner and explicitly authorized administrators.</span>
                    </div>
                  </aside>

                  <div className="tm-owner-content">
                    {ownerSection === 'overview' && (
                      <>
                        <div className="tm-owner-welcome">
                          <div><span>BUSINESS OVERVIEW</span><h2>{t('Welcome back, Founder','वापसी पर स्वागत है, ओनर')}</h2><p>Here is the current live activity available from your connected database.</p></div>
                          <div className="tm-owner-live"><i/> Live database summary</div>
                        </div>
                        <div className="tm-owner-metrics">
                          <article className="tm-owner-metric"><span>Total registered users</span><strong>{adminUsers.length}</strong><small>Profiles currently loaded</small></article>
                          <article className="tm-owner-metric"><span>Companion applications</span><strong>{adminApplications.length}</strong><small>{adminApplications.filter(x => x.status === 'pending').length} awaiting review</small></article>
                          <article className="tm-owner-metric"><span>Total bookings</span><strong>{adminBookings.length}</strong><small>Booking records currently loaded</small></article>
                          <article className="tm-owner-metric tm-owner-metric-finance"><span>TimeMate commission</span><strong>Not connected</strong><small>Payment engine setup pending · No fake revenue shown</small></article>
                        </div>
                        <div className="tm-owner-metrics tm-owner-action-metrics">
                          <article className="tm-owner-metric"><span>Pending identity checks</span><strong>{adminVerifications.filter(item => item.status === 'pending').length}</strong><small>Documents awaiting Owner review</small></article>
                          <article className="tm-owner-metric"><span>Open support tickets</span><strong>{adminSupportTickets.filter(ticket => !['resolved','closed'].includes(ticket.status)).length}</strong><small>Member requests needing attention</small></article>
                          <article className="tm-owner-metric"><span>Active safety reports</span><strong>{adminSafetyReports.filter(report => ['open','investigating'].includes(report.status)).length}</strong><small>Reports still under review</small></article>
                          <article className="tm-owner-metric"><span>Pending payout requests</span><strong>{adminPayoutRequests.filter(item => item.status === 'pending').length}</strong><small>Manual requests awaiting review</small></article>
                        </div>
                        <div className="tm-owner-grid-two">
                          <article className="tm-owner-panel">
                            <div className="tm-owner-panel-heading"><div><h3>{t('Companion applications','कम्पैनियन आवेदन')}</h3><p>Review new applications and account status.</p></div><button onClick={() => setOwnerSection('companions')}>View all →</button></div>
                            {adminApplications.length === 0 ? <p className="tm-owner-empty">No companion applications found.</p> : adminApplications.slice(0,5).map(item => <div className="tm-owner-list-row" key={item.id}><div><strong>{adminUsers.find(u => u.id === item.user_id)?.full_name || 'TimeMate member'}</strong><small>{item.city || 'City not set'} · {formatCurrency(item.hourly_rate)}/hour</small></div><StatusBadge status={item.status}/></div>)}
                          </article>
                          <article className="tm-owner-panel">
                            <div className="tm-owner-panel-heading"><div><h3>{t('Recent bookings','हाल की बुकिंग')}</h3><p>Latest booking activity from the database.</p></div><button onClick={() => setOwnerSection('bookings')}>View all →</button></div>
                            {adminBookings.length === 0 ? <p className="tm-owner-empty">No booking records found.</p> : adminBookings.slice(0,5).map(item => <div className="tm-owner-list-row" key={item.id}><div><strong>{formatCurrency(item.total_amount)}</strong><small>{formatDate(item.created_at)}</small></div><StatusBadge status={item.status}/></div>)}
                          </article>
                        </div>
                        <article className="tm-owner-panel tm-owner-setup-panel">
                          <div className="tm-owner-panel-heading"><div><h3>Business systems status</h3><p>Owner tools currently available in this dashboard. Payment collection and automated transfers still require a payment provider integration.</p></div></div>
                          <div className="tm-owner-setup-grid">
                            {[
                              ['Companion payouts','Request review workflow available','Ready'],
                              ['Country / currency setup','Owner configuration available','Ready'],
                              ['Activity management','Category configuration available','Ready'],
                              ['Identity verification','Document review workflow available','Ready'],
                              ['Support & disputes','Support tickets and safety reports available','Ready'],
                              ['Payment collection','No payment gateway connected','Setup required']
                            ].map(([label,description,status]) => <div key={label}><span className="tm-owner-pending-dot"/><strong>{label}</strong><small>{description} · {status}</small></div>)}
                          </div>
                        </article>
                      </>
                    )}

                    {ownerSection === 'analytics' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading"><div><h2>Platform Analytics</h2><p>Live breakdowns calculated from records currently loaded from the database. These are totals, not estimated trends.</p></div><span className="tm-owner-count">Live records</span></div>
                        {(() => {
                          const bookingStatuses = ['pending','confirmed','completed','rejected','cancelled'].map(status => ({label:status.replaceAll('_',' '),count:adminBookings.filter(item => item.status === status).length}));
                          const applicationStatuses = ['pending','approved','rejected','suspended'].map(status => ({label:status,count:adminApplications.filter(item => item.status === status).length}));
                          const ticketStatuses = ['open','in_progress','resolved','closed'].map(status => ({label:status.replaceAll('_',' '),count:adminSupportTickets.filter(item => item.status === status).length}));
                          const paid = adminFinancials.filter(item => item.payment_status === 'paid');
                          const gross = paid.reduce((sum,item) => sum + Number(item.gross_paise || 0),0) / 100;
                          const commission = paid.reduce((sum,item) => sum + Number(item.commission_paise || 0),0) / 100;
                          const maxBooking = Math.max(1,...bookingStatuses.map(item => item.count));
                          const maxApps = Math.max(1,...applicationStatuses.map(item => item.count));
                          const maxTickets = Math.max(1,...ticketStatuses.map(item => item.count));
                          return <>
                            <div className="tm-owner-metrics">
                              <article className="tm-owner-metric"><span>Registered profiles</span><strong>{adminUsers.length}</strong><small>Loaded profile records</small></article>
                              <article className="tm-owner-metric"><span>Booking records</span><strong>{adminBookings.length}</strong><small>All booking statuses</small></article>
                              <article className="tm-owner-metric"><span>Verified paid gross</span><strong>{formatCurrency(gross)}</strong><small>Verified payment records only</small></article>
                              <article className="tm-owner-metric"><span>Recorded commission</span><strong>{formatCurrency(commission)}</strong><small>Paid transactions only</small></article>
                            </div>
                            <div className="tm-owner-grid-two">
                              <section className="tm-platform-settings-group"><h3>Bookings by status</h3>{bookingStatuses.map(item=><div className="tm-owner-analytics-row" key={item.label}><div><span>{item.label}</span><strong>{item.count}</strong></div><div className="tm-owner-analytics-track"><i style={{width:(item.count/maxBooking*100)+'%'}}/></div></div>)}</section>
                              <section className="tm-platform-settings-group"><h3>Companion applications</h3>{applicationStatuses.map(item=><div className="tm-owner-analytics-row" key={item.label}><div><span>{item.label}</span><strong>{item.count}</strong></div><div className="tm-owner-analytics-track"><i style={{width:(item.count/maxApps*100)+'%'}}/></div></div>)}</section>
                              <section className="tm-platform-settings-group"><h3>Support tickets</h3>{ticketStatuses.map(item=><div className="tm-owner-analytics-row" key={item.label}><div><span>{item.label}</span><strong>{item.count}</strong></div><div className="tm-owner-analytics-track"><i style={{width:(item.count/maxTickets*100)+'%'}}/></div></div>)}</section>
                              <section className="tm-platform-settings-group"><h3>Global reach</h3><div className="tm-owner-list-row"><strong>Enabled countries</strong><span>{(platformSettings.enabled_countries || ['IN']).length}</span></div><div className="tm-owner-list-row"><strong>Default country</strong><span>{platformSettings.default_country || 'IN'}</span></div><div className="tm-owner-list-row"><strong>Default currency</strong><span>{platformSettings.default_currency || 'INR'}</span></div><p className="tm-display-settings-note">Country counts reflect the current platform settings; user-by-country analytics need country fields on profile records.</p></section>
                            </div>
                          </>;
                        })()}
                      </article>
                    )}

                    {ownerSection === 'activity' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading"><div><h2>Live Platform Activity</h2><p>Recent events assembled from loaded profile, booking, companion, support and safety records.</p></div><button type="button" onClick={loadAdminData} disabled={dataLoading}>Refresh activity</button></div>
                        {(() => {
                          const events = [
                            ...adminUsers.map(item=>({id:'user-'+item.id,type:'New profile',name:item.full_name || 'TimeMate member',date:item.created_at,detail:item.city || 'City not provided'})),
                            ...adminBookings.map(item=>({id:'booking-'+item.id,type:'Booking '+(item.status || 'updated'),name:'Booking '+String(item.id).slice(0,8),date:item.created_at,detail:formatCurrency(item.total_amount)})),
                            ...adminApplications.map(item=>({id:'companion-'+item.id,type:'Companion application · '+(item.status || 'submitted'),name:adminUsers.find(person=>person.id===item.user_id)?.full_name || 'Companion applicant',date:item.created_at,detail:item.city || 'City not provided'})),
                            ...adminSupportTickets.map(item=>({id:'support-'+item.id,type:'Support ticket · '+(item.status || 'open'),name:item.subject || 'Support request',date:item.created_at,detail:item.category || 'Support'})),
                            ...adminSafetyReports.map(item=>({id:'safety-'+item.id,type:'Safety report · '+(item.status || 'open'),name:item.category || 'Safety report',date:item.created_at,detail:item.priority || 'Normal priority'}))
                          ].filter(item=>item.date).sort((a,b)=>new Date(b.date).getTime()-new Date(a.date).getTime()).slice(0,40);
                          return events.length ? events.map(item=><div className="tm-owner-list-row tm-owner-activity-row" key={item.id}><div><strong>{item.type}</strong><small>{item.name} · {item.detail}</small></div><time>{formatDate(item.date)}</time></div>) : <p className="tm-owner-empty">No timestamped activity records are available yet.</p>;
                        })()}
                      </article>
                    )}

                    {ownerSection === 'reports' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading"><div><h2>Reports & Security</h2><p>Review reports and the current access-control signals available to the dashboard.</p></div><span className="tm-owner-count">Restricted access</span></div>
                        <div className="tm-owner-metrics">
                          <article className="tm-owner-metric"><span>Active safety reports</span><strong>{adminSafetyReports.filter(item=>['open','investigating'].includes(item.status)).length}</strong><small>Open or under investigation</small></article>
                          <article className="tm-owner-metric"><span>Pending identity checks</span><strong>{adminVerifications.filter(item=>item.status==='pending').length}</strong><small>Awaiting verification review</small></article>
                          <article className="tm-owner-metric"><span>Open support tickets</span><strong>{adminSupportTickets.filter(item=>!['resolved','closed'].includes(item.status)).length}</strong><small>Member support queue</small></article>
                          <article className="tm-owner-metric"><span>Suspended companions</span><strong>{adminApplications.filter(item=>item.status==='suspended').length}</strong><small>Current application status</small></article>
                        </div>
                        <div className="tm-owner-grid-two">
                          <section className="tm-platform-settings-group"><h3>Security controls</h3><div className="tm-owner-list-row"><strong>Owner dashboard access</strong><StatusBadge status={isAdmin?'active':'blocked'}/></div><div className="tm-owner-list-row"><strong>Admin authorization</strong><span>Server RPC check</span></div><div className="tm-owner-list-row"><strong>Database row-level security</strong><span>Not re-audited in this screen</span></div><p className="tm-display-settings-note">This panel does not claim that every RLS policy or function is secure. Run a separate database security audit to verify those controls.</p></section>
                          <section className="tm-platform-settings-group"><h3>Open report queues</h3><div className="tm-owner-list-row"><div><strong>Safety & verification</strong><small>Investigate reports and identity submissions</small></div><button type="button" onClick={()=>setOwnerSection('safety')}>Open →</button></div><div className="tm-owner-list-row"><div><strong>Member support</strong><small>Complaints and service requests</small></div><button type="button" onClick={()=>setOwnerSection('support')}>Open →</button></div><div className="tm-owner-list-row"><div><strong>Account management</strong><small>Review and manage member accounts</small></div><button type="button" onClick={()=>setOwnerSection('users')}>Open →</button></div></section>
                        </div>
                      </article>
                    )}

                    {ownerSection === 'quickactions' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading"><div><h2>Quick Actions</h2><p>Shortcuts to existing Owner controls. Each action opens its full management screen.</p></div></div>
                        <div className="tm-owner-quick-grid">
                          {[
                            ['Users','users','Manage member accounts'],
                            ['Companions','companions','Review applications and verification'],
                            ['Bookings','bookings','Open booking records'],
                            ['Revenue & Finance','finance','View verified payment totals'],
                            ['Payouts','payouts','Review companion payout requests'],
                            ['Countries','countries','Manage enabled countries and currencies'],
                            ['Activities','activities','Edit activity categories'],
                            ['Safety','safety','Review reports and identity checks'],
                            ['Support','support','Respond to member requests'],
                            ['Platform Settings','settings','Manage website configuration']
                          ].map(([label,id,description])=><button type="button" className="tm-owner-quick-action" key={id} onClick={()=>setOwnerSection(id)}><strong>{label}</strong><small>{description}</small><span>Open section →</span></button>)}
                        </div>
                      </article>
                    )}


                    {ownerSection === 'staff' && (
                      <article className="tm-owner-panel tm-owner-staff-panel">
                        <div className="tm-owner-panel-heading">
                          <div><h2>Staff & Permissions</h2><p>Create staff access, divide responsibilities and grant only the sections each person needs.</p></div>
                          <div className="tm-owner-staff-heading-actions"><span className="tm-owner-count">{adminStaff.length} staff</span><button type="button" className="tm-btn tm-btn-primary" onClick={()=>{setStaffDraft({userId:'',displayRole:'Support Executive',department:'Customer Support',permissions:[]});setStaffEditorOpen(true);}}>＋ Add staff</button></div>
                        </div>
                        {staffEditorOpen && <form className="tm-owner-staff-form" onSubmit={saveStaffPermissions}>
                          <div className="tm-owner-staff-form-title"><div><h3>{adminStaff.some(staff=>staff.user_id===staffDraft.userId)?'Edit staff permissions':'Assign a staff member'}</h3><p>Choose one account, then open only the sections this person needs.</p></div><button type="button" className="tm-btn tm-btn-secondary" onClick={()=>setStaffEditorOpen(false)}>Close</button></div>
                          <label>Registered TimeMate account</label>
                          <select className="tm-input" required value={staffDraft.userId} onChange={event=>setStaffDraft(current=>({...current,userId:event.target.value}))}>
                            <option value="">Select a registered user</option>
                            {adminUsers.filter(person=>person.id!==user?.id).map(person=><option key={person.id} value={person.id}>{person.full_name || person.login_id || person.id} · {adminStaff.some(staff=>staff.user_id===person.id)?'Current staff':'Registered user'} · {person.login_id || 'No username'}</option>)}
                          </select>
                          <div className="tm-owner-staff-fields">
                            <div><label>Job title / Role</label><input className="tm-input" maxLength={60} value={staffDraft.displayRole} onChange={event=>setStaffDraft(current=>({...current,displayRole:event.target.value}))}/></div>
                            <div><label>Department / Responsibility</label><input className="tm-input" maxLength={60} value={staffDraft.department} onChange={event=>setStaffDraft(current=>({...current,department:event.target.value}))}/></div>
                          </div>
                          <h3>Choose exact section access</h3>
                          <p className="tm-display-settings-note">View and Manage are separate permissions. Finance and Payout access are independently controlled.</p>
                          <div className="tm-owner-permission-grid">
                            {[
                              ['Overview','overview.view'],['Analytics','analytics.view'],['Live Activity','activity.view'],
                              ['Users','users.view','users.manage'],['Companions','companions.view','companions.manage'],
                              ['Bookings','bookings.view','bookings.manage'],['Chats','chats.view'],
                              ['Finance','finance.view'],['Payouts','payouts.view'],
                              ['Countries & Currencies','countries.view','countries.manage'],['Activities','activities.view','activities.manage'],
                              ['Safety & Verification','safety.view','safety.manage'],['Support','support.view','support.manage'],
                              ['Reports','reports.view'],['Work Management','work.view','work.manage'],['Platform Settings','settings.view','settings.manage']
                            ].map(([label,viewKey,manageKey])=>(
                              <section className="tm-owner-permission-item" key={label}>
                                <strong>{label}</strong>
                                <div>
                                  <label><input type="checkbox" checked={staffDraft.permissions.includes(viewKey)} onChange={event=>setStaffDraft(current=>({...current,permissions:event.target.checked?[...current.permissions,viewKey]:current.permissions.filter(key=>key!==viewKey)}))}/> View</label>
                                  {manageKey && <label><input type="checkbox" checked={staffDraft.permissions.includes(manageKey)} onChange={event=>setStaffDraft(current=>({...current,permissions:event.target.checked?[...current.permissions,manageKey]:current.permissions.filter(key=>key!==manageKey)}))}/> Manage</label>}
                                </div>
                              </section>
                            ))}
                          </div>
                          <div className="tm-owner-staff-actions">
                            <button className="tm-btn tm-btn-primary" type="submit" disabled={staffSaving || !staffDraft.userId}>{staffSaving ? 'Saving permissions…' : 'Save Staff Access'}</button>
                            <button className="tm-btn tm-btn-secondary" type="button" onClick={()=>{setStaffDraft({userId:'',displayRole:'Support Executive',department:'Customer Support',permissions:[]});setStaffEditorOpen(false);}}>Cancel</button>
                          </div>
                        </form>}
                        <div className="tm-owner-panel-heading"><div><h3>Current staff access</h3><p>Pause access whenever a staff member leaves or changes responsibility.</p></div></div>
                        {adminStaff.length===0 ? <p className="tm-owner-empty">No staff members have been assigned yet.</p> : adminStaff.map(staff=>(
                          <div className="tm-owner-staff-row" key={staff.user_id}>
                            <button type="button" className="tm-owner-staff-avatar" aria-label="Open staff permissions" onClick={()=>{setStaffDraft({userId:staff.user_id,displayRole:staff.display_role || '',department:staff.department || '',permissions:[...staff.permissions]});setStaffEditorOpen(true);}}><span>♙</span></button>
                            <div className="tm-owner-staff-summary"><strong>{staff.profile?.full_name || staff.profile?.login_id || staff.user_id.slice(0,8)}</strong><small>{staff.display_role} · {staff.department} · {staff.permissions.length} permissions</small><div className="tm-owner-staff-tags">{staff.permissions.map(permission=><span key={permission}>{permission}</span>)}</div></div>
                            <div className="tm-owner-staff-controls"><StatusBadge status={staff.is_active?'active':'suspended'}/><button type="button" className="tm-btn tm-btn-secondary" onClick={()=>{setStaffDraft({userId:staff.user_id,displayRole:staff.display_role || '',department:staff.department || '',permissions:[...staff.permissions]});setStaffEditorOpen(true);}}>Permissions</button><button type="button" className="tm-btn tm-btn-secondary" onClick={()=>setStaffActive(staff.user_id,!staff.is_active)}>{staff.is_active?'Pause access':'Enable access'}</button></div>
                          </div>
                        ))}
                        <p className="tm-display-settings-note">Staff permission records and Owner-only assignment are stored securely. The separate staff dashboard and permission-enforced access across all existing data actions are still being integrated; do not treat staff as active dashboard operators yet.</p>
                      </article>
                    )}

                    {ownerSection === 'work' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading"><div><h2>Work Management</h2><p>Assign separate tasks, deadlines and priorities to active staff. Staff can update only their own task progress.</p></div><span className="tm-owner-count">{adminTasks.length} tasks</span></div>
                        <form className="tm-owner-staff-form" onSubmit={createAdminTask}>
                          <h3>Create and assign task</h3>
                          <label>Task title</label><input className="tm-input" required minLength={3} maxLength={140} value={taskDraft.title} onChange={e=>setTaskDraft(v=>({...v,title:e.target.value}))}/>
                          <label>Description / instructions</label><textarea className="tm-input" rows={3} value={taskDraft.description} onChange={e=>setTaskDraft(v=>({...v,description:e.target.value}))}/>
                          <div className="tm-owner-staff-fields">
                            <div><label>Department</label><input className="tm-input" value={taskDraft.department} onChange={e=>setTaskDraft(v=>({...v,department:e.target.value}))}/></div>
                            <div><label>Assign to active staff</label><select className="tm-input" required value={taskDraft.assignedTo} onChange={e=>setTaskDraft(v=>({...v,assignedTo:e.target.value}))}><option value="">Choose staff</option>{adminStaff.filter(s=>s.is_active).map(s=><option key={s.user_id} value={s.user_id}>{s.profile?.full_name || s.profile?.login_id || s.user_id.slice(0,8)} · {s.department}</option>)}</select></div>
                            <div><label>Priority</label><select className="tm-input" value={taskDraft.priority} onChange={e=>setTaskDraft(v=>({...v,priority:e.target.value}))}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></div>
                            <div><label>Deadline</label><input className="tm-input" type="datetime-local" value={taskDraft.dueAt} onChange={e=>setTaskDraft(v=>({...v,dueAt:e.target.value}))}/></div>
                          </div>
                          <button className="tm-btn tm-btn-primary" type="submit" disabled={taskSaving || !taskDraft.assignedTo}>{taskSaving ? 'Assigning…' : 'Assign Task'}</button>
                        </form>
                        <div className="tm-owner-panel-heading"><div><h3>Task tracker</h3><p>Live status of assigned work.</p></div></div>
                        {adminTasks.length===0 ? <p className="tm-owner-empty">No tasks assigned yet.</p> : adminTasks.map(task=><div className="tm-owner-staff-row" key={task.id}><div><strong>{task.title}</strong><small>{task.department} · {task.priority.toUpperCase()} · Due {task.due_at ? formatDateTime(task.due_at) : 'not set'}</small><small>{task.description || 'No extra instructions'} · Progress {task.progress_percent}%</small></div><StatusBadge status={task.status}/></div>)}
                      </article>
                    )}

                    {ownerSection === 'users' && (
                      <article className="tm-owner-panel"><div className="tm-owner-panel-heading"><div><h2>Registered users</h2><p>Profiles currently available in TimeMate.</p></div><span className="tm-owner-count">{adminUsers.length} users</span></div>
                        <div className="tm-owner-table-wrap"><table><thead><tr><th>Name</th><th>Account type</th><th>City</th><th>Joined</th><th>Account ID</th><th>Owner actions</th></tr></thead><tbody>{adminUsers.map(item => { const companion = adminApplications.find(application => application.user_id === item.id); return <tr key={item.id}><td>{item.full_name || 'Member'}</td><td>{companion ? 'Companion' : 'Customer / Member'}</td><td>{item.city || companion?.city || '—'}</td><td>{formatDate(item.created_at)}</td><td>{String(item.id).slice(0,12)}…</td><td><div className="tm-owner-row-actions"><button type="button" onClick={() => setSelectedAdminUser(item)}>View profile</button><button type="button" disabled={item.id === user?.id} onClick={() => setAdminUserStatus(item, item.is_active === false)}>{item.is_active === false ? 'Enable account' : 'Disable account'}</button><button className="danger" disabled={item.id === user?.id} onClick={() => deleteAdminRecord('delete_user', item.id, 'user account')}>Delete account</button></div></td></tr>; })}</tbody></table></div>
                      </article>
                    )}

                    {ownerSection === 'companions' && (
                      <article className="tm-owner-panel"><div className="tm-owner-panel-heading"><div><h2>Companion management</h2><p>Approve, reject or suspend companion applications.</p></div><span className="tm-owner-count">{adminApplications.length} applications</span></div>
                        <div className="tm-owner-table-wrap"><table><thead><tr><th>Applicant</th><th>City</th><th>Hourly rate</th><th>Status</th><th>Owner actions</th></tr></thead><tbody>{adminApplications.map(item => <tr key={item.id}><td>{adminUsers.find(u => u.id === item.user_id)?.full_name || String(item.user_id).slice(0,12)}</td><td>{item.city || '—'}</td><td>{formatCurrency(item.hourly_rate)}</td><td><StatusBadge status={item.status}/></td><td><div className="tm-owner-row-actions">{item.status !== 'approved' && <button onClick={() => updateApplicationStatus(item.id,'approved')}>Approve</button>}{item.status !== 'rejected' && <button className="danger" onClick={() => updateApplicationStatus(item.id,'rejected')}>Reject</button>}{item.status === 'approved' && <button className="danger" onClick={() => updateApplicationStatus(item.id,'suspended')}>Suspend</button>}<button className="danger" onClick={() => deleteAdminRecord('delete_application', item.id, 'companion application')}>Delete application</button></div></td></tr>)}</tbody></table></div>
                      </article>
                    )}

                    {ownerSection === 'companions' && (
                      <article className="tm-owner-panel tm-verification-admin-panel">
                        <div className="tm-owner-panel-heading"><div><h2>Identity verification queue</h2><p>Private documents submitted by companions for Owner review.</p></div><span className="tm-owner-count">{adminVerifications.filter(item => item.status === 'pending').length} pending</span></div>
                        {adminVerifications.length === 0 ? <p className="tm-owner-empty">No identity verification submissions yet.</p> : adminVerifications.map(item => {
                          const applicant = adminUsers.find(person => person.id === item.user_id);
                          const companion = adminApplications.find(person => person.id === item.companion_id);
                          return <div className="tm-verification-admin-row" key={item.id}>
                            <div><strong>{applicant?.full_name || 'TimeMate member'}</strong><small>{companion?.city || 'City not set'} · Submitted {formatDate(item.submitted_at)}</small><StatusBadge status={item.status} /></div>
                            <div className="tm-owner-row-actions"><button onClick={() => openVerificationDocument(item.file_path)}>View document</button>{item.status === 'pending' && <><button onClick={() => reviewCompanionVerification(item, 'approved')}>Verify</button><button className="danger" onClick={() => reviewCompanionVerification(item, 'rejected')}>Reject</button></>}</div>
                          </div>;
                        })}
                      </article>
                    )}

                    {ownerSection === 'bookings' && (
                      <article className="tm-owner-panel"><div className="tm-owner-panel-heading"><div><h2>Booking management</h2><p>Current booking records. Payment status will be connected with the payment engine.</p></div><span className="tm-owner-count">{adminBookings.length} bookings</span></div>
                        <div className="tm-owner-table-wrap"><table><thead><tr><th>Booking</th><th>Customer</th><th>Companion</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>{adminBookings.map(item => <tr key={item.id}><td>{String(item.id).slice(0,10)}…</td><td>{String(item.customer_id || '—').slice(0,10)}…</td><td>{String(item.companion_id || '—').slice(0,10)}…</td><td>{formatCurrency(item.total_amount)}</td><td><StatusBadge status={item.status}/></td><td>{formatDate(item.created_at)}</td></tr>)}</tbody></table></div>
                      </article>
                    )}

                    {ownerSection === 'scaling' && (
                      <section className="tm-owner-capacity">
                        <div className="tm-owner-panel tm-capacity-hero">
                          <div className="tm-owner-panel-heading"><div><span className="tm-owner-eyebrow">PLATFORM ENGINEERING</span><h2>Capacity & Scaling Center</h2><p>Plan, measure and protect TimeMate as traffic grows from the first users to a crore-user platform.</p></div><span className="tm-owner-count">Architecture readiness</span></div>
                          <div className="tm-capacity-notice"><strong>Important: no load test has been run from this dashboard.</strong><span>Numbers below are target test stages, not verified concurrent-user capacity. Live capacity must be measured against the deployed app, Supabase plan and real workloads.</span></div>
                          <div className="tm-capacity-stages">
                            {['1,000','10,000','1 lakh','10 lakh'].map((stage,index)=><div key={stage}><small>LOAD TEST {index+1}</small><strong>{stage}</strong><span>Concurrent-user target</span></div>)}
                          </div>
                        </div>
                        <div className="tm-capacity-grid">
                          <article className="tm-owner-panel"><h3>Database Capacity</h3><p>Supabase Postgres connection limits, CPU, RAM, IOPS, query latency, indexes, RLS overhead and read/write bottlenecks.</p><span className="tm-capacity-tag">Measure: DB CPU · connections · p95 query</span></article>
                          <article className="tm-owner-panel"><h3>Server Scaling</h3><p>Cloudflare Workers request limits, CPU time, subrequests, concurrency, regional execution and Supabase connection pooling.</p><span className="tm-capacity-tag">Measure: Worker errors · CPU · p95 latency</span></article>
                          <article className="tm-owner-panel"><h3>Performance</h3><p>Measure login, profile, search, chat, booking and Owner Dashboard separately on mobile and desktop.</p><span className="tm-capacity-tag">Target: p50 / p95 / p99 response time</span></article>
                          <article className="tm-owner-panel"><h3>High Traffic Testing</h3><p>Ramp traffic in stages: 1,000 → 10,000 → 1 lakh → 10 lakh concurrent users. Include ramp-up, sustained load, spike and soak tests.</p><span className="tm-capacity-tag">Run only with a controlled test environment</span></article>
                          <article className="tm-owner-panel"><h3>Crore Users Architecture</h3><p>Plan database partitioning, read replicas where supported, caching, CDN, queues, background jobs and stateless horizontal scaling.</p><span className="tm-capacity-tag">Architecture roadmap</span></article>
                          <article className="tm-owner-panel"><h3>Crash Protection</h3><p>Verify backups and point-in-time recovery, restore drills, health alerts, error monitoring, rate limits and traffic-spike protection.</p><span className="tm-capacity-tag">Measure: RPO · RTO · recovery drill</span></article>
                          <article className="tm-owner-panel"><h3>Cost Planning</h3><p>Build monthly cost estimates at each user stage using measured database compute, Worker usage, bandwidth, storage, egress and observability.</p><span className="tm-capacity-tag">No cost estimate until plan and usage are measured</span></article>
                        </div>
                        <article className="tm-owner-panel"><div className="tm-owner-panel-heading"><div><h3>Required test sequence</h3><p>Do not jump to one million or ten million users before the previous stage passes.</p></div></div>
                          <ol className="tm-capacity-checklist"><li>Record current Supabase and Cloudflare plan limits and production baseline.</li><li>Instrument critical flows and capture p50, p95, p99, error rate and database saturation.</li><li>Run 1,000-user test in an isolated/staging environment and fix bottlenecks.</li><li>Repeat at 10,000, 1 lakh and 10 lakh only after safe pass criteria are met.</li><li>Run restore drills, spike tests and cost-per-active-user analysis.</li></ol>
                        </article>
                      </section>
                    )}

                    {ownerSection === 'settings' && (
                      <article className="tm-owner-panel tm-platform-settings-panel">
                        <div className="tm-owner-panel-heading">
                          <div><h2>Platform Settings</h2><p>Control TimeMate website behaviour. Changes are saved securely to Supabase.</p></div>
                          <span className="tm-owner-count">{platformSettingsLoaded ? 'Settings loaded' : 'Loading settings…'}</span>
                        </div>

                        {!platformSettingsLoaded ? (
                          <p className="tm-owner-empty">Loading saved platform settings…</p>
                        ) : (
                          <form className="tm-platform-settings-form" onSubmit={savePlatformSettings}>
                            <section className="tm-platform-settings-group">
                              <h3>General Website</h3>
                              <label>Website Name</label>
                              <input className="tm-input" maxLength={80} value={platformSettings.site_name} onChange={(event) => updatePlatformSetting('site_name', event.target.value)} />
                              <label>Support Email</label>
                              <input className="tm-input" type="email" maxLength={254} placeholder="support@example.com" value={platformSettings.support_email} onChange={(event) => updatePlatformSetting('support_email', event.target.value)} />
                            </section>

                            <section className="tm-platform-settings-group">
                              <h3>Access & Availability</h3>
                              {[
                                ['allow_new_signups','Allow new user registrations','When disabled, new account creation is blocked.'],
                                ['maintenance_mode','Maintenance mode','Temporarily restricts the member experience. Owner access remains available.'],
                                ['allow_companion_applications','Allow companion applications','Show the application option and accept new companion applications.']
                              ].map(([key,label,description]) => (
                                <label className="tm-platform-setting-row" key={key}>
                                  <span><strong>{label}</strong><small>{description}</small></span>
                                  <input type="checkbox" checked={Boolean(platformSettings[key])} onChange={(event) => updatePlatformSetting(key, event.target.checked)} />
                                </label>
                              ))}
                            </section>

                            <section className="tm-platform-settings-group">
                              <h3>Community & Trust</h3>
                              {[
                                ['require_companion_verification','Require identity verification','A companion application cannot be approved until its verification is approved.'],
                                ['public_feed_enabled','Enable public Home Feed','Turn the community feed on or off for members.'],
                                ['comments_enabled','Allow comments','Members cannot add new comments when this is disabled.']
                              ].map(([key,label,description]) => (
                                <label className="tm-platform-setting-row" key={key}>
                                  <span><strong>{label}</strong><small>{description}</small></span>
                                  <input type="checkbox" checked={Boolean(platformSettings[key])} onChange={(event) => updatePlatformSetting(key, event.target.checked)} />
                                </label>
                              ))}
                            </section>

                            <section className="tm-platform-settings-group">
                              <h3>Display & Appearance</h3>
                              <label>Website Theme</label>
                              <select className="tm-input" value={platformSettings.display_theme || 'dark'} onChange={(event) => updatePlatformSetting('display_theme', event.target.value)}>
                                <option value="dark">Dark</option>
                                <option value="light">Light</option>
                                <option value="system">Use device setting</option>
                              </select>
                              <label>Primary Accent Colour</label>
                              <div className="tm-display-color-control">
                                <input type="color" aria-label="Primary accent colour" value={platformSettings.display_accent || '#18aab4'} onChange={(event) => updatePlatformSetting('display_accent', event.target.value)} />
                                <span>{platformSettings.display_accent || '#18aab4'}</span>
                              </div>
                              <label>Font Size</label>
                              <select className="tm-input" value={platformSettings.display_font_size || 'medium'} onChange={(event) => updatePlatformSetting('display_font_size', event.target.value)}>
                                <option value="small">Small</option>
                                <option value="medium">Medium</option>
                                <option value="large">Large</option>
                              </select>
                              <label>Layout Spacing</label>
                              <select className="tm-input" value={platformSettings.display_density || 'comfortable'} onChange={(event) => updatePlatformSetting('display_density', event.target.value)}>
                                <option value="comfortable">Comfortable</option>
                                <option value="compact">Compact</option>
                              </select>
                              <label>Default Member Home Page</label>
                              <select className="tm-input" value={platformSettings.display_home || 'explore'} onChange={(event) => updatePlatformSetting('display_home', event.target.value)}>
                                <option value="explore">Explore Companions</option>
                                <option value="feed">Home Feed</option>
                              </select>
                              <p className="tm-display-settings-note">These options control the appearance and first screen shown to members. Changes apply after saving and refreshing the website.</p>
                            </section>

                            <button className="tm-btn tm-btn-primary" type="submit" disabled={platformSettingsSaving || !isAdmin}>
                              {platformSettingsSaving ? 'Saving settings…' : 'Save All Settings'}
                            </button>
                          </form>
                        )}
                      </article>
                    )}

                    {ownerSection === 'activities' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading"><div><h2>Activities & Categories</h2><p>Manage the activities companions can select in their applications.</p></div><span className="tm-owner-count">{(platformSettings.activity_categories || ACTIVITIES).length} categories</span></div>
                        <form className="tm-platform-settings-form" onSubmit={saveActivityCategories}>
                          <section className="tm-platform-settings-group">
                            <h3>Add a new activity</h3>
                            <div className="tm-owner-row-actions">
                              <input className="tm-input" value={activityDraft} maxLength="60" placeholder="Example: Museum Visits" onChange={(event) => setActivityDraft(event.target.value)} />
                              <button className="tm-btn tm-btn-primary tm-btn-small" type="button" disabled={!activityDraft.trim() || (platformSettings.activity_categories || ACTIVITIES).length >= 40} onClick={() => {
                                const value = activityDraft.trim();
                                const current = platformSettings.activity_categories || ACTIVITIES;
                                if (value && !current.some((item) => item.toLowerCase() === value.toLowerCase())) {
                                  updatePlatformSetting('activity_categories', [...current, value]);
                                  setActivityDraft('');
                                }
                              }}>Add Category</button>
                            </div>
                            <p className="tm-display-settings-note">Maximum 40 categories. Category names are saved in the existing secure platform settings record.</p>
                          </section>
                          <section className="tm-platform-settings-group">
                            <h3>Active activities</h3>
                            {(platformSettings.activity_categories || ACTIVITIES).map((activity) => (
                              <div className="tm-owner-list-row" key={activity}>
                                <strong>{activity}</strong>
                                <button className="tm-btn tm-btn-danger tm-btn-small" type="button" disabled={(platformSettings.activity_categories || ACTIVITIES).length <= 1} onClick={() => updatePlatformSetting('activity_categories', (platformSettings.activity_categories || ACTIVITIES).filter((item) => item !== activity))}>Delete</button>
                              </div>
                            ))}
                          </section>
                          <button className="tm-btn tm-btn-primary" type="submit" disabled={platformSettingsSaving || !isAdmin}>Save Activity Categories</button>
                        </form>
                      </article>
                    )}

                    {ownerSection === 'support' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading">
                          <div><h2>Support Center</h2><p>Review member requests, reply, set priority and track resolution.</p></div>
                          <span className="tm-owner-count">{adminSupportTickets.filter(ticket => !['resolved','closed'].includes(ticket.status)).length} open tickets</span>
                        </div>
                        <div className="tm-owner-row-actions" style={{marginBottom:14}}>
                          <button type="button" onClick={loadAdminData}>Refresh tickets</button>
                        </div>
                        {adminSupportTickets.length === 0 ? (
                          <p className="tm-owner-empty">No support tickets have been submitted yet.</p>
                        ) : adminSupportTickets.map(ticket => {
                          const member = adminUsers.find(item => item.id === ticket.user_id);
                          return (
                            <section className="tm-support-ticket" key={ticket.id}>
                              <div className="tm-owner-panel-heading">
                                <div>
                                  <h3>{ticket.subject}</h3>
                                  <p>{member?.full_name || 'TimeMate member'} · {ticket.category} · {formatDate(ticket.created_at)}</p>
                                </div>
                                <StatusBadge status={ticket.status}/>
                              </div>
                              <p className="tm-support-ticket-message">{ticket.message}</p>
                              <div className="tm-support-ticket-controls">
                                <label>Priority
                                  <select className="tm-input" value={ticket.priority} onChange={event => updateSupportTicket(ticket.id,{priority:event.target.value})}>
                                    <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option>
                                  </select>
                                </label>
                                <label>Status
                                  <select className="tm-input" value={ticket.status} onChange={event => updateSupportTicket(ticket.id,{status:event.target.value})}>
                                    <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
                                  </select>
                                </label>
                              </div>
                              {ticket.admin_reply && <div className="tm-support-admin-reply"><strong>Previous Owner reply</strong><p>{ticket.admin_reply}</p></div>}
                              <label className="tm-support-reply-label">Reply to member</label>
                              <textarea className="tm-input tm-support-reply-input" rows="3" maxLength="5000" placeholder="Write a helpful response…" value={supportReplyDrafts[ticket.id] ?? ticket.admin_reply ?? ''} onChange={event => setSupportReplyDrafts(current => ({...current,[ticket.id]:event.target.value}))}/>
                              <div className="tm-owner-row-actions">
                                <button type="button" disabled={!String(supportReplyDrafts[ticket.id] ?? ticket.admin_reply ?? '').trim()} onClick={() => updateSupportTicket(ticket.id,{admin_reply:String(supportReplyDrafts[ticket.id] ?? ticket.admin_reply ?? '').trim(),status:'in_progress'})}>Send reply</button>
                                <button type="button" className="danger" onClick={() => updateSupportTicket(ticket.id,{status:'resolved'})}>Mark resolved</button>
                              </div>
                            </section>
                          );
                        })}
                      </article>
                    )}

                    {ownerSection === 'finance' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading">
                          <div><h2>Revenue & Finance</h2><p>Verified Razorpay payments, platform commission and companion earnings.</p></div>
                          <span className="tm-owner-count">{adminFinancials.length} paid bookings</span>
                        </div>
                        {(() => {
                          const amountOf = item => Math.max(0, Number(item.total_amount) || 0);
                          const totalBookingValue = adminBookings.reduce((sum, item) => sum + amountOf(item), 0);
                          const completedValue = adminBookings.filter(item => item.status === 'completed').reduce((sum, item) => sum + amountOf(item), 0);
                          const pendingValue = adminBookings.filter(item => item.status === 'pending').reduce((sum, item) => sum + amountOf(item), 0);
                          const confirmedValue = adminBookings.filter(item => item.status === 'confirmed').reduce((sum, item) => sum + amountOf(item), 0);
                          const settledFinancials = adminFinancials.filter(item => item.payment_status === 'paid');
                          const paidGross = settledFinancials.reduce((sum, item) => sum + Number(item.gross_paise || 0), 0) / 100;
                          const commissionTotal = settledFinancials.reduce((sum, item) => sum + Number(item.commission_paise || 0), 0) / 100;
                          const companionNetTotal = settledFinancials.reduce((sum, item) => sum + Number(item.companion_net_paise || 0), 0) / 100;
                          return (
                            <>
                              <div className="tm-owner-metrics">
                                <article className="tm-owner-metric"><span>Verified Razorpay payments</span><strong>{formatCurrency(paidGross)}</strong><small>{adminFinancials.length} paid booking transactions</small></article>
                                <article className="tm-owner-metric"><span>TimeMate commission</span><strong>{formatCurrency(commissionTotal)}</strong><small>Snapshot rate saved per booking</small></article>
                                <article className="tm-owner-metric"><span>Companion net earnings</span><strong>{formatCurrency(companionNetTotal)}</strong><small>Net companion share after commission; available after completion</small></article>
                                <article className="tm-owner-metric"><span>Current commission rate</span><strong>{(commissionBps / 100).toFixed(2)}%</strong><small>Applies to new payment orders</small></article>
                                <article className="tm-owner-metric"><span>Total booking value</span><strong>{formatCurrency(totalBookingValue)}</strong><small>{adminBookings.length} booking records · all statuses</small></article>
                                <article className="tm-owner-metric"><span>Completed booking value</span><strong>{formatCurrency(completedValue)}</strong><small>{adminBookings.filter(item => item.status === 'completed').length} completed bookings · not verified as paid</small></article>
                                <article className="tm-owner-metric"><span>Pending booking value</span><strong>{formatCurrency(pendingValue)}</strong><small>{adminBookings.filter(item => item.status === 'pending').length} awaiting response</small></article>
                                <article className="tm-owner-metric"><span>Confirmed booking value</span><strong>{formatCurrency(confirmedValue)}</strong><small>{adminBookings.filter(item => item.status === 'confirmed').length} confirmed bookings</small></article>
                              </div>
                              <section className="tm-platform-settings-group">
                                <h3>Commission settings</h3>
                                <p>Change the rate for future payment orders only. Existing bookings keep their saved commission snapshot.</p>
                                <div className="tm-owner-row-actions"><input className="tm-input" style={{maxWidth:150}} type="number" min="0" max="50" step="0.5" value={commissionDraft} onChange={event => setCommissionDraft(event.target.value)}/><button type="button" onClick={async () => { const rate=Number(commissionDraft); if(!isAdmin || !Number.isFinite(rate) || rate<0 || rate>50){setError('Commission must be between 0% and 50%.');return;} const {error:saveError}=await supabase.from('timemate_commission_settings').update({commission_bps:Math.round(rate*100),updated_by:user.id,updated_at:new Date().toISOString()}).eq('id',1); if(saveError){setError(getErrorMessage(saveError));return;} setCommissionBps(Math.round(rate*100));setSuccess('Commission rate saved for new payment orders.'); }}>Save commission</button></div>
                              </section>
                              <div className="tm-owner-grid-two">
                                <section className="tm-platform-settings-group">
                                  <h3>Booking status summary</h3>
                                  {['pending','confirmed','completed','rejected','cancelled'].map(status => {
                                    const rows = adminBookings.filter(item => item.status === status);
                                    const value = rows.reduce((sum,item) => sum + amountOf(item),0);
                                    return <div className="tm-owner-list-row" key={status}><div><strong>{status.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())}</strong><small>{rows.length} bookings</small></div><strong>{formatCurrency(value)}</strong></div>;
                                  })}
                                </section>
                                <section className="tm-platform-settings-group">
                                  <h3>Payment & commission status</h3>
                                  <p className="tm-display-settings-note">These totals come from server-verified Razorpay payment records. Refunds are not yet automated; review refund requests separately before making manual gateway refunds.</p>
                                  <div className="tm-owner-list-row"><strong>Collected payments</strong><span>{formatCurrency(paidGross)}</span></div>
                                  <div className="tm-owner-list-row"><strong>Recorded refunds</strong><span>Not integrated yet</span></div>
                                  <div className="tm-owner-list-row"><strong>TimeMate commission</strong><span>{formatCurrency(commissionTotal)}</span></div>
                                  <div className="tm-owner-list-row"><strong>Companion net earnings</strong><span>{formatCurrency(companionNetTotal)}</span></div>
                                  <p className="tm-display-settings-note">A customer payment is captured after booking confirmation. Companion funds remain pending until both parties confirm completion; only then are they available for payout.</p>
                                </section>
                              </div>
                              <section className="tm-platform-settings-group">
                                <h3>Recent booking ledger</h3>
                                {adminBookings.length === 0 ? <p className="tm-owner-empty">No booking records available.</p> : <div className="tm-owner-table-wrap"><table><thead><tr><th>Booking</th><th>Booking date</th><th>Amount</th><th>Status</th></tr></thead><tbody>{adminBookings.slice(0,30).map(item => <tr key={item.id}><td>{String(item.id).slice(0,8)}…</td><td>{formatDate(item.created_at)}</td><td>{formatCurrency(amountOf(item))}</td><td><StatusBadge status={item.status}/></td></tr>)}</tbody></table></div>}
                              </section>
                            </>
                          );
                        })()}
                      </article>
                    )}

                    {ownerSection === 'payouts' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading"><div><h2>Companion Wallet Payouts</h2><p>Review requests backed by reserved wallet funds. Complete supported transfer and save its reference.</p></div><span className="tm-owner-count">{adminPayoutRequests.filter(item => item.status === 'pending').length} pending</span></div>
                        <div className="tm-owner-row-actions" style={{marginBottom:14}}><button type="button" onClick={loadAdminData} disabled={dataLoading}>Refresh payout requests</button></div>
                        <p className="tm-display-settings-note">Only verified wallet balances can be requested. Owner must complete the external transfer through an approved payout provider and record the transaction reference. Automated RazorpayX payouts require separate activation and credentials.</p>
                        {adminPayoutRequests.length === 0 ? <p className="tm-owner-empty">No payout requests have been submitted.</p> : adminPayoutRequests.map(request => {
                          const member = adminUsers.find(item => item.id === request.user_id);
                          const draft = payoutDrafts[request.id] || {};
                          const note = draft.note ?? request.admin_note ?? '';
                          const reference = draft.reference ?? request.payment_reference ?? '';
                          return (
                            <section className="tm-support-ticket" key={request.id}>
                              <div className="tm-owner-panel-heading"><div><h3>{formatCurrency(request.amount)}</h3><p>{member?.full_name || 'Companion'} · {request.payout_destination || 'Destination not provided'} · {formatDate(request.created_at)}</p></div><StatusBadge status={request.status}/></div>
                              <label className="tm-support-reply-label">Owner note</label>
                              <textarea className="tm-input tm-support-reply-input" rows="2" maxLength="2000" value={note} onChange={event => setPayoutDrafts(current => ({...current,[request.id]:{...current[request.id],note:event.target.value}}))} placeholder="Add review note…"/>
                              <label className="tm-support-reply-label">External payment reference (required to mark paid)</label>
                              <input className="tm-input" maxLength="180" value={reference} onChange={event => setPayoutDrafts(current => ({...current,[request.id]:{...current[request.id],reference:event.target.value}}))} placeholder="UTR / transaction reference"/>
                              <div className="tm-owner-row-actions">
                                <button type="button" disabled={request.status === 'paid'} onClick={() => updatePayoutRequest(request.id,{status:'approved',admin_note:note,payment_reference:reference})}>Approve</button>
                                <button type="button" className="danger" disabled={request.status === 'paid'} onClick={() => updatePayoutRequest(request.id,{status:'rejected',admin_note:note,payment_reference:reference})}>Reject</button>
                                <button type="button" disabled={!['approved','processing'].includes(request.status) || !reference.trim()} onClick={() => updatePayoutRequest(request.id,{status:'paid',admin_note:note,payment_reference:reference})}>Mark Paid</button>
                              </div>
                            </section>
                          );
                        })}
                      </article>
                    )}

                    {ownerSection === 'safety' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading">
                          <div><h2>Safety & Verification</h2><p>Review identity checks and member safety reports. Use suspension controls carefully and investigate before taking action.</p></div>
                          <span className="tm-owner-count">{adminSafetyReports.filter(report => ['open','investigating'].includes(report.status)).length} active reports</span>
                        </div>
                        <div className="tm-owner-row-actions" style={{marginBottom:14}}>
                          <button type="button" onClick={loadAdminData}>Refresh safety data</button>
                        </div>
                        <section className="tm-platform-settings-group">
                          <h3>{t('Identity verification queue','पहचान सत्यापन सूची')}</h3>
                          {adminVerifications.length === 0 ? <p className="tm-owner-empty">No identity verification submissions found.</p> : adminVerifications.map(item => {
                            const companion = adminApplications.find(app => app.id === item.companion_id);
                            const member = adminUsers.find(person => person.id === item.user_id);
                            return (
                              <div className="tm-owner-list-row" key={item.id}>
                                <div><strong>{member?.full_name || 'Companion member'}</strong><small>{companion?.city || 'City not set'} · Submitted {formatDate(item.submitted_at)}</small><StatusBadge status={item.status}/></div>
                                <div className="tm-owner-row-actions">
                                  <button type="button" onClick={() => openVerificationDocument(item.file_path)}>View document</button>
                                  {item.status === 'pending' && <><button type="button" onClick={() => reviewCompanionVerification(item,'approved')}>Verify</button><button type="button" className="danger" onClick={() => reviewCompanionVerification(item,'rejected')}>Reject</button></>}
                                </div>
                              </div>
                            );
                          })}
                        </section>
                        <section className="tm-platform-settings-group">
                          <h3>Member safety reports</h3>
                          {adminSafetyReports.length === 0 ? <p className="tm-owner-empty">No safety reports have been submitted.</p> : adminSafetyReports.map(report => {
                            const reporter = adminUsers.find(person => person.id === report.reporter_id);
                            const target = adminUsers.find(person => person.id === report.reported_user_id);
                            const draft = safetyReportDrafts[report.id] ?? report.admin_note ?? '';
                            return (
                              <section className="tm-support-ticket" key={report.id}>
                                <div className="tm-owner-panel-heading"><div><h3>{report.category.replaceAll('_',' ')}</h3><p>Reported by {reporter?.full_name || 'Member'} · About {target?.full_name || 'Companion'} · {formatDate(report.created_at)}</p></div><StatusBadge status={report.status}/></div>
                                <p className="tm-support-ticket-message">{report.description}</p>
                                <div className="tm-support-ticket-controls">
                                  <label>Priority<select className="tm-input" value={report.priority} onChange={event => updateSafetyReport(report.id,{priority:event.target.value})}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
                                  <label>Status<select className="tm-input" value={report.status} onChange={event => updateSafetyReport(report.id,{status:event.target.value})}><option value="open">Open</option><option value="investigating">Investigating</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select></label>
                                </div>
                                <label className="tm-support-reply-label">Internal Owner note</label>
                                <textarea className="tm-input tm-support-reply-input" rows="3" maxLength="5000" placeholder="Record investigation notes or the action taken…" value={draft} onChange={event => setSafetyReportDrafts(current => ({...current,[report.id]:event.target.value}))}/>
                                <div className="tm-owner-row-actions"><button type="button" onClick={() => updateSafetyReport(report.id,{admin_note:String(draft).trim() || null})}>Save Owner note</button></div>
                              </section>
                            );
                          })}
                        </section>
                      </article>
                    )}

                    {ownerSection === 'countries' && (
                      <article className="tm-owner-panel">
                        <div className="tm-owner-panel-heading">
                          <div>
                            <h2>Countries &amp; Currencies</h2>
                            <p>Choose supported countries and the default country for new visitors.</p>
                          </div>
                          <span className="tm-owner-count">{(platformSettings.enabled_countries || ['IN']).length} enabled</span>
                        </div>
                        <section className="tm-platform-settings-group">
                          <h3>{t('Supported countries','समर्थित देश')}</h3>
                          <p>Enable at least one country. Currency codes are assigned from this supported list.</p>
                          {GLOBAL_COUNTRIES.map((country) => {
                            const enabled = (platformSettings.enabled_countries || ['IN']).includes(country.code);
                            return (
                              <label key={country.code} className="tm-owner-list-row" style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={enabled}
                                  onChange={(event) => {
                                    const current = platformSettings.enabled_countries || ['IN'];
                                    const next = event.target.checked
                                      ? [...new Set([...current, country.code])]
                                      : current.filter((code) => code !== country.code);
                                    if (!next.length) {
                                      setError('At least one country must remain enabled.');
                                      return;
                                    }
                                    updatePlatformSetting('enabled_countries', next);
                                    if (!next.includes(platformSettings.default_country)) {
                                      const nextDefault = next[0];
                                      updatePlatformSetting('default_country', nextDefault);
                                      updatePlatformSetting('default_currency', countryCurrency(nextDefault));
                                    }
                                  }}
                                />
                                <span style={{ flex:  1 }}>
                                  <strong>{country.name}</strong>
                                  <small>{country.code} · {country.currency} ({country.symbol})</small>
                                </span>
                                <StatusBadge status={enabled ? 'active' : 'disabled'} />
                              </label>
                            );
                          })}
                        </section>
                        <section className="tm-platform-settings-group">
                          <h3>{t('Default country & currency','डिफ़ॉल्ट देश और मुद्रा')}</h3>
                          <label>Default country for new visitors</label>
                          <select
                            className="tm-input"
                            value={platformSettings.default_country || 'IN'}
                            onChange={(event) => {
                              const code = event.target.value;
                              updatePlatformSetting('default_country', code);
                              updatePlatformSetting('default_currency', ({ IN: 'INR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', AE: 'AED', SG: 'SGD' })[code]);
                            }}
                          >
                            {GLOBAL_COUNTRIES.filter((country) => (platformSettings.enabled_countries || ['IN']).includes(country.code))
                              .map((country) => <option key={country.code} value={country.code}>{country.name} — {country.currency}</option>)}
                          </select>
                          <p>Default currency: <strong>{platformSettings.default_currency || 'INR'}</strong>. Currency conversion and localized payment processing are not connected yet.</p>
                        </section>
                        <div className="tm-owner-row-actions">
                          <button
                            className="tm-btn tm-btn-primary"
                            type="button"
                            disabled={platformSettingsSaving}
                            onClick={() => savePlatformSettings({ preventDefault: () => {} })}
                          >
                            {platformSettingsSaving ? 'Saving…' : 'Save Countries & Currencies'}
                          </button>
                        </div>
                      </article>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        )}
      </main>

      <aside className="tm-social-right-rail" aria-label="TimeMate discovery">
        <section className="tm-right-panel">
          <div className="tm-right-panel-heading"><h3>Trending Topics</h3><button type="button" onClick={() => setActiveTab('explore')}>Explore</button></div>
          {['#CoffeeAndConversation','#CityExploration','#TravelTogether','#FoodAndDining','#WeekendPlans'].map((tag,index) => <button type="button" className="tm-trend-row" key={tag} onClick={() => { setSearchText(tag.slice(1)); setActiveTab('explore'); }}><span className="tm-trend-rank">{index+1}</span><span><strong>{tag}</strong><small>Explore this topic</small></span><span className="tm-trend-spark">{['⌁','〰','⌁','〰','⌁'][index]}</span></button>)}
        </section>
        <section className="tm-right-panel">
          <div className="tm-right-panel-heading"><h3>Discover TimeMate</h3><button type="button" onClick={() => setActiveTab('explore')}>View all</button></div>
          <button type="button" className="tm-discover-card" onClick={() => setActiveTab('explore')}><span className="tm-discover-icon">✦</span><span><strong>Find your next connection</strong><small>Explore companions and activities near you.</small></span><ChevronRight size={17}/></button>
          <button type="button" className="tm-discover-card" onClick={() => setActiveTab('bookings')}><span className="tm-discover-icon">▦</span><span><strong>Plan something together</strong><small>View and manage your bookings.</small></span><ChevronRight size={17}/></button>
        </section>
        <section className="tm-right-note"><ShieldCheck size={18}/><div><strong>Your safety matters</strong><p>Keep conversations respectful. Report anything that makes you uncomfortable.</p><button type="button" onClick={() => setActiveTab('settings')}>Safety & settings</button></div></section>
      </aside>

      <footer className="tm-footer tm-dashboard-footer">
        <span>© {new Date().getFullYear()} TimeMate</span>
        <span>Connect. Explore. Enjoy.</span>
        <span>Adults 18+ only</span>
        {platformSettings.support_email && <span><a href={`mailto:${platformSettings.support_email}`}>Support: {platformSettings.support_email}</a></span>}
      </footer>

      {createPortal(
        <div className="tm-dock-portal">
        <nav className="tm-mobile-dock" aria-label="Main navigation">
          {[
            { id: 'feed', icon: Home, label: 'Home' },
            { id: 'explore', icon: Compass, label: 'Explore' },
            { id: 'connections', icon: Heart, label: 'Likes' },
            { id: 'chat', icon: MessageCircle, label: 'Chats' },
            { id: 'profile', icon: User, label: 'Profile' }
          ].map((item) => {
            const Icon = item.icon;
  
            return (
              <button
                key={item.id}
                className={
                  activeTab === item.id ? 'active' : ''
                }
                onClick={() => { setActiveTab(item.id); setGesturePanel(null); }}
                aria-current={activeTab === item.id ? 'page' : undefined}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        </div>,
        document.body
      )}

    </div>
  );
      }

