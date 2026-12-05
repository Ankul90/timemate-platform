import React, {
  useCallback,
  useEffect,
  useMemo,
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
  MapPin,
  Menu,
  MessageCircle,
  MoreHorizontal,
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
import './style.css';

/* ==========================================
   TIMEMATE CONFIGURATION
========================================== */

const APP_NAME = 'TimeMate';
const MINIMUM_AGE = 18;

const ACTIVITIES = [
  'Coffee & Conversation',
  'City Exploration',
  'Food & Dining',
  'Shopping',
  'Movies & Entertainment',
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

function formatDate(value) {
  if (!value) return 'Not available';

  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function formatDateTime(value) {
  if (!value) return 'Not scheduled';

  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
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
      <div className="tm-loading-logo">T</div>
      <h2>TimeMate</h2>
      <p>Preparing your experience...</p>
      <div className="tm-loader" />
    </div>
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

  const [companions, setCompanions] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);

  const [isAdmin, setIsAdmin] = useState(false);

  const [adminUsers, setAdminUsers] = useState([]);
  const [adminApplications, setAdminApplications] = useState([]);
  const [adminBookings, setAdminBookings] = useState([]);

  const [activeTab, setActiveTab] = useState('explore');

  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [searchText, setSearchText] = useState('');

  const [selectedCompanion, setSelectedCompanion] = useState(null);
  const [selectedConversation, setSelectedConversation] = useState(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const [authMode, setAuthMode] = useState('login');

  const [authForm, setAuthForm] = useState({
    fullName: '',
    email: '',
    password: '',
    dateOfBirth: '',
    city: ''
  });

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    city: '',
    dateOfBirth: ''
  });

  const [applicationForm, setApplicationForm] = useState({
    bio: '',
    city: '',
    hourlyRate: '',
    activities: []
  });

  const [bookingForm, setBookingForm] = useState({
    startTime: '',
    endTime: '',
    location: '',
    notes: ''
  });

  const [messageText, setMessageText] = useState('');

  const unreadNotifications = useMemo(
    () => notifications.filter((item) => !item.is_read).length,
    [notifications]
  );

  const filteredCompanions = useMemo(() => {
    const search = searchText.trim().toLowerCase();

    if (!search) return companions;

    return companions.filter((item) => {
      const name =
        item.profiles?.full_name || item.full_name || '';

      const city =
        item.city || item.profiles?.city || '';

      const bio = item.bio || '';

      return `${name} ${city} ${bio}`
        .toLowerCase()
        .includes(search);
    });
  }, [companions, searchText]);

  /* ==========================================
     AUTHENTICATION SESSION
  ========================================== */

  useEffect(() => {
    let mounted = true;

    async function initializeAuth() {
      try {
        const {
          data: { session: currentSession },
          error: sessionError
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!mounted) return;

        setSession(currentSession);
        setUser(currentSession?.user || null);
        setLoading(false);
      } catch (err) {
        if (mounted) {
          setError(getErrorMessage(err));
          setLoading(false);
        }
      }
    }

    initializeAuth();

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        if (!mounted) return;

        setSession(newSession);
        setUser(newSession?.user || null);
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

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
      setMessages([]);
      return;
    }

    loadDashboardData();
  }, [user?.id]);

  /* ==========================================
     LOAD PROFILE
  ========================================== */

  const loadProfile = useCallback(async () => {
    if (!user?.id) return null;

    const { data, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    setProfile(data || null);

    if (data) {
      setProfileForm({
        fullName: data.full_name || '',
        city: data.city || '',
        dateOfBirth: data.date_of_birth || ''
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
      const { data: profilesData, error: profilesError } =
        await supabase
          .from('profiles')
          .select('id, full_name, city, avatar_url')
          .in('id', userIds);

      if (profilesError) throw profilesError;

      profileRows = profilesData || [];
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
  }, []);

  /* ==========================================
     LOAD BOOKINGS
  ========================================== */

  const loadBookings = useCallback(async () => {
    if (!user?.id) return;

    const { data, error: bookingError } = await supabase
      .from('bookings')
      .select('*')
      .or(
        `customer_id.eq.${user.id},companion_id.eq.${user.id}`
      )
      .order('created_at', { ascending: false });

    if (bookingError) throw bookingError;

    setBookings(data || []);
  }, [user?.id]);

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

  /* ==========================================
     LOAD MY COMPANION APPLICATION
  ========================================== */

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
      .or(`customer_id.eq.${user.id},companion_id.eq.${user.id}`)
      .order('created_at', { ascending: false });

    if (conversationError) throw conversationError;

    setConversations(data || []);
  }, [user?.id]);

  /* ==========================================
     LOAD DASHBOARD DATA
  ========================================== */

  const loadDashboardData = useCallback(async () => {
    if (!user?.id) return;

    setDataLoading(true);
    setError('');

    try {
      await Promise.all([
        loadProfile(),
        loadCompanions(),
        loadBookings(),
        loadNotifications(),
        loadMyApplication(),
        loadConversations()
      ]);

      await checkAdminAccess();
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
    loadMyApplication,
    loadConversations,
    checkAdminAccess
  ]);

  /* ==========================================
     LOGIN / SIGNUP
  ========================================== */

  async function handleAuth(event) {
    event.preventDefault();

    setError('');
    setSuccess('');

    const email = authForm.email.trim().toLowerCase();
    const password = authForm.password;

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    setLoading(true);

    try {
      if (authMode === 'signup') {
        const age = ageFromDate(authForm.dateOfBirth);

        if (!authForm.fullName.trim()) {
          throw new Error('Please enter your full name.');
        }

        if (!authForm.dateOfBirth || age < MINIMUM_AGE) {
          throw new Error('You must be at least 18 years old.');
        }

        if (!authForm.city.trim()) {
          throw new Error('Please enter your city.');
        }

        const { data, error: signupError } =
          await supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                full_name: authForm.fullName.trim(),
                date_of_birth: authForm.dateOfBirth,
                city: authForm.city.trim()
              }
            }
          });

        if (signupError) throw signupError;

        if (data.session) {
          setSuccess('Account created successfully.');
        } else {
          setSuccess(
            'Account created. Please verify your email before signing in.'
          );
        }
      } else {
        const { error: loginError } =
          await supabase.auth.signInWithPassword({
            email,
            password
          });

        if (loginError) throw loginError;

        setSuccess('Welcome back to TimeMate.');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  /* ==========================================
     LOGOUT
  ========================================== */

  async function logout() {
    setError('');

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

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          full_name: profileForm.fullName.trim(),
          city: profileForm.city.trim(),
          date_of_birth: profileForm.dateOfBirth || null,
          updated_at: new Date().toISOString()
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      await loadProfile();

      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  /* ==========================================
     SUBMIT COMPANION APPLICATION
  ========================================== */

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
        hourly_rate: rate,
        activities: applicationForm.activities,
        status: existing?.status || 'pending',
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

  /* ==========================================
     CREATE BOOKING
  ========================================== */

  async function createBooking(companion) {
    if (!user?.id || !companion?.user_id) {
      setError('Please sign in to make a booking.');
      return;
    }

    setError('');
    setSuccess('');

    const start = new Date(bookingForm.startTime);
    const end = new Date(bookingForm.endTime);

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
      const { error: bookingError } = await supabase
        .from('bookings')
        .insert({
          customer_id: user.id,
          companion_id: companion.user_id,
          start_time: start.toISOString(),
          end_time: end.toISOString(),
          total_amount: amount,
          status: 'pending',
          location: bookingForm.location.trim(),
          notes: bookingForm.notes.trim()
        });

      if (bookingError) throw bookingError;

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

  /* ==========================================
     UPDATE BOOKING STATUS
  ========================================== */

  async function updateBookingStatus(bookingId, newStatus) {
    if (!user?.id) return;

    const allowedStatuses = [
      'confirmed',
      'rejected',
      'cancelled',
      'completed'
    ];

    if (!allowedStatuses.includes(newStatus)) {
      setError('Invalid booking status.');
      return;
    }

    setError('');
    setSuccess('');

    try {
      let query = supabase
        .from('bookings')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', bookingId);

      if (newStatus === 'confirmed' || newStatus === 'rejected') {
        query = query.eq('companion_id', user.id);
      } else if (newStatus === 'completed') {
        query = query.eq('companion_id', user.id);
      } else {
        query = query.or(
          `customer_id.eq.${user.id},companion_id.eq.${user.id}`
        );
      }

      const { error: updateError } = await query;

      if (updateError) throw updateError;

      await loadBookings();

      setSuccess('Booking status updated.');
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

  async function openConversation(booking) {
    if (!user?.id || !booking) return;

    setError('');
    setSuccess('');

    try {
      if (booking.status !== 'confirmed') {
        throw new Error(
          'Private chat is available only after a booking is confirmed.'
        );
      }

      const { data: existing, error: findError } = await supabase
        .from('conversations')
        .select('*')
        .eq('booking_id', booking.id)
        .maybeSingle();

      if (findError) throw findError;

      let conversation = existing;

      if (!conversation) {
        const { data, error: createError } = await supabase
          .from('conversations')
          .insert({
            booking_id: booking.id,
            customer_id: booking.customer_id,
            companion_id: booking.companion_id,
            participant_a: booking.customer_id,
            participant_b: booking.companion_id
          })
          .select()
          .single();

        if (createError) throw createError;

        conversation = data;
      }

      setSelectedConversation(conversation);
      setActiveTab('chat');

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

    try {
      const { data, error: messageError } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (messageError) throw messageError;

      setMessages(data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  /* ==========================================
     SEND MESSAGE
  ========================================== */

  async function sendMessage(event) {
    event.preventDefault();

    if (!user?.id || !selectedConversation?.id) return;

    const content = messageText.trim();

    if (!content) return;

    if (content.length > 3000) {
      setError('Message is too long. Maximum 3000 characters.');
      return;
    }

    setError('');

    try {
      const { error: sendError } = await supabase
        .from('messages')
        .insert({
          conversation_id: selectedConversation.id,
          sender_id: user.id,
          content
        });

      if (sendError) throw sendError;

      setMessageText('');

      await loadMessages(selectedConversation.id);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  /* ==========================================
     REALTIME MESSAGE SUBSCRIPTION
  ========================================== */

  useEffect(() => {
    if (!selectedConversation?.id) return;

    const channel = supabase
      .channel(`timemate-chat-${selectedConversation.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${selectedConversation.id}`
        },
        () => {
          loadMessages(selectedConversation.id);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedConversation?.id, loadMessages]);

  /* ==========================================
     PROFILE PHOTO UPLOAD
  ========================================== */

  async function uploadProfilePhoto(event) {
    const file = event.target.files?.[0];

    if (!file || !user?.id) return;

    setError('');
    setSuccess('');

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5 MB.');
      return;
    }

    try {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (!allowedTypes.includes(file.type)) {
        throw new Error('Please upload a JPG, PNG, WEBP or GIF image.');
      }

      const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1];
      const filePath = `${user.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type
        });

      if (uploadError) {
        if (uploadError.message?.toLowerCase().includes('bucket')) {
          throw new Error('Storage bucket "avatars" is missing. Run TimeMate-Supabase-FINAL.sql in Supabase SQL Editor.');
        }
        if (uploadError.message?.toLowerCase().includes('row-level security') || uploadError.message?.toLowerCase().includes('permission')) {
          throw new Error('Photo upload permission denied. Run the Storage policies in TimeMate-Supabase-FINAL.sql.');
        }
        throw uploadError;
      }

      const { data: publicData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      const avatarUrl = publicData.publicUrl;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString()
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      await loadProfile();

      setSuccess('Profile photo uploaded successfully.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      event.target.value = '';
    }
  }

  /* ==========================================
     ADMIN DASHBOARD DATA
  ========================================== */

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
        bookingsResult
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
          .order('created_at', { ascending: false })
      ]);

      if (usersResult.error) throw usersResult.error;
      if (applicationsResult.error) throw applicationsResult.error;
      if (bookingsResult.error) throw bookingsResult.error;

      setAdminUsers(usersResult.data || []);
      setAdminApplications(applicationsResult.data || []);
      setAdminBookings(bookingsResult.data || []);
    } catch (err) {
      setError(
        'Admin data could not be loaded. Check Admin database permissions. ' +
        getErrorMessage(err)
      );
    } finally {
      setDataLoading(false);
    }
  }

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

  /* ==========================================
     REALTIME NOTIFICATIONS
  ========================================== */

  useEffect(() => {
    if (!user?.id) return;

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
        () => {
          loadNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, loadNotifications]);

  /* ==========================================
     AUTH SCREEN
  ========================================== */

  if (loading) {
    return <LoadingScreen />;
  }

  if (!session || !user) {
    return (
      <div className="tm-page tm-auth-page">
        <header className="tm-header">
          <div className="tm-brand">
            <div className="tm-logo">T</div>
            <span>TimeMate</span>
          </div>

          <span className="tm-header-tag">
            Connect. Explore. Enjoy.
          </span>
        </header>

        <main className="tm-auth-layout">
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
              <div className="tm-logo tm-logo-large">T</div>

              <h2>
                {authMode === 'login'
                  ? 'Welcome back'
                  : 'Create your account'}
              </h2>

              <p>
                {authMode === 'login'
                  ? 'Sign in to continue your TimeMate journey.'
                  : 'Join TimeMate and discover new experiences.'}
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

                  <input
                    className="tm-input"
                    type="text"
                    placeholder="Enter your full name"
                    value={authForm.fullName}
                    onChange={(e) =>
                      setAuthForm({
                        ...authForm,
                        fullName: e.target.value
                      })
                    }
                    required
                  />

                  <label>Date of Birth</label>

                  <input
                    className="tm-input"
                    type="date"
                    value={authForm.dateOfBirth}
                    onChange={(e) =>
                      setAuthForm({
                        ...authForm,
                        dateOfBirth: e.target.value
                      })
                    }
                    required
                  />

                  <label>City</label>

                  <input
                    className="tm-input"
                    type="text"
                    placeholder="Your city"
                    value={authForm.city}
                    onChange={(e) =>
                      setAuthForm({
                        ...authForm,
                        city: e.target.value
                      })
                    }
                    required
                  />
                </>
              )}

              <label>Email Address</label>

              <input
                className="tm-input"
                type="email"
                placeholder="you@example.com"
                value={authForm.email}
                onChange={(e) =>
                  setAuthForm({
                    ...authForm,
                    email: e.target.value
                  })
                }
                required
              />

              <label>Password</label>

              <input
                className="tm-input"
                type="password"
                placeholder="Minimum 8 characters"
                minLength={8}
                value={authForm.password}
                onChange={(e) =>
                  setAuthForm({
                    ...authForm,
                    password: e.target.value
                  })
                }
                required
              />

              <button
                type="submit"
                className="tm-btn tm-btn-primary tm-btn-full"
                disabled={loading}
              >
                {loading
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}

                <ChevronRight size={18} />
              </button>
            </form>

            <div className="tm-auth-switch">
              {authMode === 'login'
                ? "Don't have an account?"
                : 'Already have an account?'}

              <button
                type="button"
                onClick={() => {
                  setAuthMode(
                    authMode === 'login' ? 'signup' : 'login'
                  );
                  setError('');
                  setSuccess('');
                }}
              >
                {authMode === 'login' ? 'Sign Up' : 'Sign In'}
              </button>
            </div>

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

  const navigation = [
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'bookings', label: 'My Bookings', icon: CalendarDays },
    { id: 'chat', label: 'Messages', icon: MessageCircle },
    { id: 'apply', label: 'Become a Companion', icon: UserPlus },
    { id: 'application', label: 'My Application', icon: ShieldCheck },
    { id: 'profile', label: 'My Profile', icon: User }
  ];

  if (isAdmin) {
    navigation.push({
      id: 'admin',
      label: 'Admin Dashboard',
      icon: Settings
    });
  }

  const displayName =
    profile?.full_name ||
    user.user_metadata?.full_name ||
    user.email ||
    'TimeMate Member';

  /* ==========================================
     MAIN APPLICATION UI
  ========================================== */

  return (
    <div className="tm-page tm-dashboard-page">

      <header className="tm-header tm-dashboard-header">
        <div className="tm-brand">
          <div className="tm-logo">T</div>
          <span>TimeMate</span>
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
            className="tm-icon-btn"
            title="Notifications"
            onClick={() =>
              setShowNotifications(!showNotifications)
            }
          >
            <Bell size={19} />

            {unreadNotifications > 0 && (
              <span className="tm-notification-dot">
                {unreadNotifications}
              </span>
            )}
          </button>

          <button
            className="tm-profile-shortcut"
            onClick={() => setActiveTab('profile')}
          >
            <Avatar
              name={displayName}
              image={profile?.avatar_url}
            />

            <span>{displayName}</span>
            <ChevronDown size={15} />
          </button>

          <button
            className="tm-icon-btn"
            title="Logout"
            onClick={logout}
          >
            <LogOut size={18} />
          </button>

          <button
            className="tm-icon-btn tm-mobile-menu-button"
            onClick={() =>
              setMobileMenuOpen(!mobileMenuOpen)
            }
          >
            <Menu size={20} />
          </button>
        </div>
      </header>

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

            <button
              className="tm-text-btn"
              onClick={markAllNotificationsRead}
            >
              Mark all read
            </button>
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
                  Connect with approved companions and plan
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
                          image={companion.profiles?.avatar_url}
                          size="large"
                        />

                        <button
                          className="tm-favorite-btn"
                          title="Add to favorites"
                          onClick={() =>
                            toggleFavorite(companion.user_id)
                          }
                        >
                          <Heart size={18} />
                        </button>
                      </div>

                      <div className="tm-companion-body">
                        <h3>{name}</h3>

                        <p className="tm-location">
                          <MapPin size={15} />
                          {companion.city ||
                            companion.profiles?.city ||
                            'Location not provided'}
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
                              {formatCurrency(companion.hourly_rate)}
                            </strong>
                            <small> / hour</small>
                          </div>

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
                    </article>
                  );
                })}
              </div>
            )}
          </section>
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
                <label>Start Date & Time</label>

                <input
                  className="tm-input"
                  type="datetime-local"
                  value={bookingForm.startTime}
                  min={new Date().toISOString().slice(0, 16)}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      startTime: e.target.value
                    })
                  }
                  required
                />

                <label>End Date & Time</label>

                <input
                  className="tm-input"
                  type="datetime-local"
                  value={bookingForm.endTime}
                  onChange={(e) =>
                    setBookingForm({
                      ...bookingForm,
                      endTime: e.target.value
                    })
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
                  {formatCurrency(selectedCompanion.hourly_rate)}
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
            BOOKINGS PAGE
        ================================= */}

        {activeTab === 'bookings' && (
          <section>
            <div className="tm-section-heading">
              <div>
                <h1>My Bookings</h1>
                <p>Manage your companion appointments.</p>
              </div>

              <button
                className="tm-btn tm-btn-secondary"
                onClick={loadBookings}
              >
                Refresh
              </button>
            </div>

            {bookings.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No bookings yet"
                description="Your booking requests will appear here."
              />
            ) : (
              <div className="tm-list">
                {bookings.map((booking) => {
                  const isCustomer =
                    booking.customer_id === user.id;

                  const isCompanion =
                    booking.companion_id === user.id;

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

                          <p>
                            <MapPin size={14} />
                            {booking.location ||
                              'Location available after confirmation'}
                          </p>

                          <strong>
                            {formatCurrency(booking.total_amount)}
                          </strong>
                        </div>
                      </div>

                      <div className="tm-list-actions">
                        <StatusBadge status={booking.status} />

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

                        {['pending', 'confirmed'].includes(
                          booking.status
                        ) && (
                          <button
                            className="tm-btn tm-btn-secondary tm-btn-small"
                            onClick={() =>
                              updateBookingStatus(
                                booking.id,
                                'cancelled'
                              )
                            }
                          >
                            Cancel
                          </button>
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
                          isCompanion && (
                            <button
                              className="tm-btn tm-btn-secondary tm-btn-small"
                              onClick={() =>
                                updateBookingStatus(
                                  booking.id,
                                  'completed'
                                )
                              }
                            >
                              Complete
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

        {activeTab === 'chat' && (
          <section>
            <div className="tm-section-heading">
              <div>
                <h1>Private Messages</h1>
                <p>
                  Conversations connected to confirmed bookings.
                </p>
              </div>
            </div>

            {!selectedConversation ? (
              <div className="tm-list">
                {bookings
                  .filter(
                    (booking) => booking.status === 'confirmed'
                  )
                  .map((booking) => (
                    <article
                      className="tm-list-card"
                      key={booking.id}
                    >
                      <div className="tm-list-card-main">
                        <div className="tm-list-icon">
                          <MessageCircle size={22} />
                        </div>

                        <div>
                          <h3>Confirmed Booking</h3>
                          <p>
                            {formatDateTime(booking.start_time)}
                          </p>
                        </div>
                      </div>

                      <button
                        className="tm-btn tm-btn-primary tm-btn-small"
                        onClick={() =>
                          openConversation(booking)
                        }
                      >
                        Open Chat
                      </button>
                    </article>
                  ))}

                {bookings.filter(
                  (booking) => booking.status === 'confirmed'
                ).length === 0 && (
                  <EmptyState
                    icon={MessageCircle}
                    title="No conversations available"
                    description="Confirm a booking to start a private conversation."
                  />
                )}
              </div>
            ) : (
              <div className="tm-chat-window">
                <div className="tm-chat-header">
                  <button
                    className="tm-icon-btn"
                    onClick={() => {
                      setSelectedConversation(null);
                      setMessages([]);
                    }}
                  >
                    <ChevronLeft size={20} />
                  </button>

                  <div>
                    <h3>TimeMate Conversation</h3>
                    <p>Private booking conversation</p>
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
                    >
                      <p>{message.content}</p>

                      <small>
                        {formatDateTime(message.created_at)}
                      </small>
                    </div>
                  ))}

                  {messages.length === 0 && (
                    <EmptyState
                      icon={MessageCircle}
                      title="Start your conversation"
                      description="Send a message to begin."
                    />
                  )}
                </div>

                <form
                  className="tm-chat-input"
                  onSubmit={sendMessage}
                >
                  <input
                    className="tm-input"
                    type="text"
                    placeholder="Write a message..."
                    value={messageText}
                    onChange={(e) =>
                      setMessageText(e.target.value)
                    }
                  />

                  <button
                    type="submit"
                    className="tm-btn tm-btn-primary"
                    disabled={!messageText.trim()}
                  >
                    <Send size={18} />
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* =================================
            BECOME A COMPANION
        ================================= */}

        {activeTab === 'apply' && (
          <section className="tm-content-card">
            <div className="tm-section-heading">
              <div>
                <h1>Become a Companion</h1>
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

              <label>Hourly Rate (INR)</label>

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
                {ACTIVITIES.map((activity) => (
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
            <h1>My Companion Application</h1>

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
                      {COMPANION_STATUSES[
                        companionProfile.status
                      ] || companionProfile.status}
                    </h2>

                    <p>
                      Your application status is shown here.
                    </p>
                  </div>

                  <StatusBadge
                    status={companionProfile.status}
                  />
                </div>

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

                <button
                  className="tm-btn tm-btn-secondary"
                  onClick={() => setActiveTab('apply')}
                >
                  Edit Application
                </button>

                <button
                  className="tm-btn tm-btn-secondary"
                  onClick={toggleAvailability}
                  disabled={
                    companionProfile.status !== 'approved'
                  }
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
                <h1>My Profile</h1>
                <p>Manage your personal information.</p>
              </div>
            </div>

            <div className="tm-profile-photo-section">
              <Avatar
                name={displayName}
                image={profile?.avatar_url}
                size="large"
              />

              <div>
                <h3>{displayName}</h3>
                <p>{user.email}</p>

                <label className="tm-btn tm-btn-secondary tm-upload-btn">
                  <ImageIcon size={17} />
                  Change Photo

                  <input
                    type="file"
                    accept="image/*"
                    onChange={uploadProfilePhoto}
                    hidden
                  />
                </label>
              </div>
            </div>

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

              <label>Email</label>

              <input
                className="tm-input"
                type="email"
                value={user.email || ''}
                disabled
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
          </section>
        )}

        {/* =================================
            ADMIN DASHBOARD
        ================================= */}

        {activeTab === 'admin' && (
          <section>
            {!isAdmin ? (
              <EmptyState
                icon={ShieldCheck}
                title="Admin access required"
                description="This area is restricted to authorized administrators."
              />
            ) : (
              <>
                <div className="tm-section-heading">
                  <div>
                    <span className="tm-eyebrow">
                      TIMEMATE CONTROL CENTER
                    </span>

                    <h1>Admin Dashboard</h1>

                    <p>
                      Manage users, companion applications and bookings.
                    </p>
                  </div>

                  <button
                    className="tm-btn tm-btn-secondary"
                    onClick={loadAdminData}
                  >
                    Refresh Data
                  </button>
                </div>

                <div className="tm-stats-grid">
                  <div className="tm-stat-card">
                    <Users size={23} />
                    <span>Total Profiles</span>
                    <strong>{adminUsers.length}</strong>
                  </div>

                  <div className="tm-stat-card">
                    <ShieldCheck size={23} />
                    <span>Applications</span>
                    <strong>
                      {adminApplications.length}
                    </strong>
                  </div>

                  <div className="tm-stat-card">
                    <CalendarDays size={23} />
                    <span>Total Bookings</span>
                    <strong>{adminBookings.length}</strong>
                  </div>

                  <div className="tm-stat-card">
                    <Clock size={23} />
                    <span>Pending Applications</span>
                    <strong>
                      {
                        adminApplications.filter(
                          (item) => item.status === 'pending'
                        ).length
                      }
                    </strong>
                  </div>
                </div>

                <div className="tm-admin-section">
                  <div className="tm-section-heading">
                    <div>
                      <h2>Companion Applications</h2>
                      <p>Review and manage applications.</p>
                    </div>
                  </div>

                  {adminApplications.length === 0 ? (
                    <EmptyState
                      icon={ShieldCheck}
                      title="No applications"
                      description="New applications will appear here."
                    />
                  ) : (
                    <div className="tm-table-wrap">
                      <table className="tm-table">
                        <thead>
                          <tr>
                            <th>Applicant ID</th>
                            <th>City</th>
                            <th>Hourly Rate</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>

                        <tbody>
                          {adminApplications.map((item) => (
                            <tr key={item.id}>
                              <td>{item.user_id}</td>
                              <td>{item.city}</td>
                              <td>
                                {formatCurrency(item.hourly_rate)}
                              </td>
                              <td>
                                <StatusBadge status={item.status} />
                              </td>
                              <td>
                                {item.status === 'pending' && (
                                  <div className="tm-table-actions">
                                    <button
                                      className="tm-btn tm-btn-primary tm-btn-small"
                                      onClick={() =>
                                        updateApplicationStatus(
                                          item.id,
                                          'approved'
                                        )
                                      }
                                    >
                                      Approve
                                    </button>

                                    <button
                                      className="tm-btn tm-btn-danger tm-btn-small"
                                      onClick={() =>
                                        updateApplicationStatus(
                                          item.id,
                                          'rejected'
                                        )
                                      }
                                    >
                                      Reject
                                    </button>
                                  </div>
                                )}

                                {item.status === 'approved' && (
                                  <button
                                    className="tm-btn tm-btn-secondary tm-btn-small"
                                    onClick={() =>
                                      updateApplicationStatus(
                                        item.id,
                                        'suspended'
                                      )
                                    }
                                  >
                                    Suspend
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="tm-admin-section">
                  <h2>Registered Profiles</h2>

                  <div className="tm-table-wrap">
                    <table className="tm-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>City</th>
                          <th>Date Joined</th>
                        </tr>
                      </thead>

                      <tbody>
                        {adminUsers.map((item) => (
                          <tr key={item.id}>
                            <td>{item.full_name || 'Member'}</td>
                            <td>{item.city || 'Not provided'}</td>
                            <td>{formatDate(item.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="tm-admin-section">
                  <h2>Booking Records</h2>

                  <div className="tm-table-wrap">
                    <table className="tm-table">
                      <thead>
                        <tr>
                          <th>Booking ID</th>
                          <th>Amount</th>
                          <th>Status</th>
                          <th>Date</th>
                        </tr>
                      </thead>

                      <tbody>
                        {adminBookings.map((item) => (
                          <tr key={item.id}>
                            <td>{item.id}</td>
                            <td>
                              {formatCurrency(item.total_amount)}
                            </td>
                            <td>
                              <StatusBadge status={item.status} />
                            </td>
                            <td>{formatDate(item.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        )}
      </main>

      <footer className="tm-footer tm-dashboard-footer">
        <span>© {new Date().getFullYear()} TimeMate</span>
        <span>Connect. Explore. Enjoy.</span>
        <span>Adults 18+ only</span>
      </footer>

      <nav className="tm-mobile-dock">
        {[
          { id: 'explore', icon: Home, label: 'Explore' },
          { id: 'bookings', icon: CalendarDays, label: 'Bookings' },
          { id: 'chat', icon: MessageCircle, label: 'Chat' },
          { id: 'profile', icon: User, label: 'Profile' }
        ].map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              className={
                activeTab === item.id ? 'active' : ''
              }
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
