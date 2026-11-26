import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard, Users, FolderKanban, GraduationCap, Calendar as CalendarIcon,
  BookOpen, Tags, Settings, Plus, Search, Phone, MessageCircle, Copy, Check,
  Edit2, Trash2, CheckCircle2, Clock, AlertCircle, CalendarPlus, ArrowUpRight,
  Download, Upload, LogOut, Menu, X, ChevronLeft, ChevronRight, RotateCcw,
  ShieldCheck, Database, History, ExternalLink, RefreshCw, ArrowUpDown, Filter,
  Lock, Mail, Eye, EyeOff, AlertTriangle, FileSpreadsheet
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from './supabaseClient';

// --- DEFAULT SEED DATA ---
const DEFAULT_CATEGORIES = [
  { name: 'Instrumentation Engineering', is_active: true },
  { name: 'Electrical Engineering', is_active: true },
  { name: 'Chemical Engineering', is_active: true },
  { name: 'Mechanical Engineering', is_active: true },
];

const DEFAULT_STATUSES = [
  { name: 'New Lead', color: '#3B82F6', sort_order: 1, is_active: true, is_conversion_status: false },
  { name: 'Not Contacted', color: '#64748B', sort_order: 2, is_active: true, is_conversion_status: false },
  { name: 'Contacted', color: '#06B6D4', sort_order: 3, is_active: true, is_conversion_status: false },
  { name: 'Interested', color: '#8B5CF6', sort_order: 4, is_active: true, is_conversion_status: false },
  { name: 'Follow-up Required', color: '#F59E0B', sort_order: 5, is_active: true, is_conversion_status: false },
  { name: 'Negotiation', color: '#EC4899', sort_order: 6, is_active: true, is_conversion_status: false },
  { name: 'Not Interested', color: '#94A3B8', sort_order: 7, is_active: true, is_conversion_status: false },
  { name: 'Admission Confirmed', color: '#10B981', sort_order: 8, is_active: true, is_conversion_status: true },
  { name: 'Lost', color: '#EF4444', sort_order: 9, is_active: true, is_conversion_status: false },
];

const DEFAULT_COURSES = [
  { name: 'Industrial Automation & PLC/SCADA', categoryNames: ['Instrumentation Engineering', 'Electrical Engineering'] },
  { name: 'Process Control & Field Instrumentation', categoryNames: ['Instrumentation Engineering', 'Chemical Engineering'] },
  { name: 'Power Systems & High Voltage Design', categoryNames: ['Electrical Engineering'] },
  { name: 'Process Simulation & HYSYS', categoryNames: ['Chemical Engineering'] },
  { name: 'CAD/CAM & Piping Engineering', categoryNames: ['Mechanical Engineering', 'Chemical Engineering'] },
  { name: 'HVAC & Thermal Systems Design', categoryNames: ['Mechanical Engineering'] },
];

const getTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const addDaysStr = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatDateDisplay = (dateStr) => {
  if (!dateStr) return '—';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const cleanPhone = (num) => (num || '').replace(/[^0-9+]/g, '');
const cleanWhatsApp = (num) => (num || '').replace(/[^0-9]/g, '');

export default function App() {
  // Auth state
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Navigation & UI state
  const [activeNav, setActiveNav] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);

  // CRM Data state
  const [categories, setCategories] = useState([]);
  const [courses, setCourses] = useState([]); // { id, name, is_active, category_ids: [] }
  const [statuses, setStatuses] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [followups, setFollowups] = useState([]);
  const [conversions, setConversions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Filtering, Search & Pagination
  const [globalSearch, setGlobalSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterCourse, setFilterCourse] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterFollowup, setFilterFollowup] = useState('all');
  const [filterAdmissionDate, setFilterAdmissionDate] = useState('');
  const [sortBy, setSortBy] = useState('updated_at');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Modals & Drawers
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [selectedContactId, setSelectedContactId] = useState(null);
  const [followupModalContact, setFollowupModalContact] = useState(null);
  const [conversionConfirm, setConversionConfirm] = useState(null); // { contact, targetStatusId, pendingFormData }
  const [reverseConfirm, setReverseConfirm] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);

  // Calendar state
  const [calView, setCalView] = useState('month'); // 'month' | 'week' | 'day'
  const [calDate, setCalDate] = useState(new Date());
  const [selectedCalDay, setSelectedCalDay] = useState(getTodayStr());

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // --- AUTH INITIALIZATION ---
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  // --- LOAD & SEED CLOUD DATA ---
  const fetchAllData = async (userId) => {
    if (!supabase || !userId) return;
    setDataLoading(true);
    try {
      // Ensure profile exists
      await supabase.from('profiles').upsert({ id: userId, email: session?.user?.email || '' }, { onConflict: 'id' });

      let [catRes, courseRes, ccRes, statusRes, contactRes, fuRes, convRes, auditRes] = await Promise.all([
        supabase.from('categories').select('*').order('created_at', { ascending: true }),
        supabase.from('courses').select('*').order('created_at', { ascending: true }),
        supabase.from('course_categories').select('*'),
        supabase.from('lead_statuses').select('*').order('sort_order', { ascending: true }),
        supabase.from('contacts').select('*').is('archived_at', null).order('updated_at', { ascending: false }),
        supabase.from('followup_history').select('*').order('interaction_date', { ascending: false }),
        supabase.from('conversion_history').select('*').order('conversion_date', { ascending: false }),
        supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50),
      ]);

      let loadedCats = catRes.data || [];
      let loadedStatuses = statusRes.data || [];
      let loadedCourses = courseRes.data || [];
      let loadedCC = ccRes.data || [];

      // First-login automatic seeding
      if (loadedCats.length === 0) {
        const { data: insertedCats } = await supabase
          .from('categories')
          .insert(DEFAULT_CATEGORIES.map((c) => ({ ...c, user_id: userId })))
          .select();
        loadedCats = insertedCats || [];

        if (loadedCats.length > 0 && loadedCourses.length === 0) {
          for (const dc of DEFAULT_COURSES) {
            const { data: newCourse } = await supabase
              .from('courses')
              .insert({ user_id: userId, name: dc.name, is_active: true })
              .select()
              .single();
            if (newCourse) {
              loadedCourses.push(newCourse);
              const matchedCatIds = loadedCats
                .filter((cat) => dc.categoryNames.includes(cat.name))
                .map((cat) => ({ course_id: newCourse.id, category_id: cat.id }));
              if (matchedCatIds.length > 0) {
                await supabase.from('course_categories').insert(matchedCatIds);
                loadedCC.push(...matchedCatIds);
              }
            }
          }
        }
      }

      if (loadedStatuses.length === 0) {
        const { data: insertedStatuses } = await supabase
          .from('lead_statuses')
          .insert(DEFAULT_STATUSES.map((s) => ({ ...s, user_id: userId })))
          .select();
        loadedStatuses = insertedStatuses || [];
      }

      const mappedCourses = loadedCourses.map((c) => ({
        ...c,
        category_ids: loadedCC.filter((cc) => cc.course_id === c.id).map((cc) => cc.category_id),
      }));

      setCategories(loadedCats);
      setCourses(mappedCourses);
      setStatuses(loadedStatuses.sort((a, b) => a.sort_order - b.sort_order));
      setContacts(contactRes.data || []);
      setFollowups(fuRes.data || []);
      setConversions(convRes.data || []);
      setAuditLogs(auditRes.data || []);
    } catch (err) {
      showToast(err.message || 'Failed to sync with Supabase', 'error');
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (session?.user?.id) {
      fetchAllData(session.user.id);
    }
  }, [session?.user?.id]);

  // --- AUTH HANDLERS ---
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    setAuthSubmitting(true);
    try {
      if (authMode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (authMode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setAuthMessage('Account created! You can now log in.');
        setAuthMode('login');
      } else if (authMode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setAuthMessage('Password reset instructions sent to your email.');
      }
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setContacts([]);
  };

  // --- HELPER LOOKUPS ---
  const getCategoryName = (id) => categories.find((c) => c.id === id)?.name || 'Uncategorized';
  const getCourseName = (id) => courses.find((c) => c.id === id)?.name || 'Not Selected';
  const getStatusObj = (id) => statuses.find((s) => s.id === id) || { name: 'Unknown', color: '#64748B' };
  const admissionStatus = useMemo(
    () => statuses.find((s) => s.is_conversion_status || s.name.toLowerCase() === 'admission confirmed'),
    [statuses]
  );

  const copyToClipboard = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast('Copied to clipboard');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // --- DASHBOARD METRICS ---
  const today = getTodayStr();
  const tomorrow = addDaysStr(1);
  const next7Days = addDaysStr(7);

  const leads = useMemo(() => contacts.filter((c) => c.contact_type === 'lead'), [contacts]);
  const customers = useMemo(() => contacts.filter((c) => c.contact_type === 'customer'), [contacts]);

  const todaysFollowups = useMemo(
    () => leads.filter((c) => c.next_followup_date === today),
    [leads, today]
  );

  const overdueFollowups = useMemo(
    () => leads.filter((c) => c.next_followup_date && c.next_followup_date < today),
    [leads, today]
  );

  const upcoming7DayFollowups = useMemo(
    () => leads.filter((c) => c.next_followup_date && c.next_followup_date > today && c.next_followup_date <= next7Days),
    [leads, today, next7Days]
  );

  const conversionRate = useMemo(() => {
    const total = leads.length + customers.length;
    if (total === 0) return '0.0%';
    return `${((customers.length / total) * 100).toFixed(1)}%`;
  }, [leads.length, customers.length]);

  // --- CORE CRM MUTATIONS ---
  const logAudit = async (contactId, action, oldValues = null, newValues = null) => {
    if (!supabase || !session?.user?.id) return;
    await supabase.from('audit_logs').insert({
      user_id: session.user.id,
      contact_id: contactId,
      action,
      old_values: oldValues,
      new_values: newValues,
    });
  };

  const executeConversionToCustomer = async (contactId, statusId, notes = 'Admission Confirmed', updatedFields = null) => {
    const userId = session.user.id;
    if (updatedFields) {
      await supabase.from('contacts').update({ ...updatedFields, updated_at: new Date().toISOString() }).eq('id', contactId);
    }
    const { error } = await supabase.rpc('convert_lead_to_customer', {
      p_contact_id: contactId,
      p_admission_status_id: statusId,
      p_notes: notes,
    });
    if (error) {
      // Fallback atomic-style update if RPC wasn't created
      await supabase.from('contacts').update({
        contact_type: 'customer',
        lead_status_id: statusId,
        admission_date: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq('id', contactId);
      await supabase.from('conversion_history').insert({
        user_id: userId,
        contact_id: contactId,
        previous_classification: 'lead',
        new_classification: 'customer',
        notes,
      });
      await logAudit(contactId, 'LEAD_CONVERTED_TO_CUSTOMER', { contact_type: 'lead' }, { contact_type: 'customer', notes });
    }
    showToast('Admission confirmed! Student moved to Customers.');
    await fetchAllData(userId);
  };

  const handleReverseConversion = async (contact, reason) => {
    const userId = session.user.id;
    const defaultLeadStatus = statuses.find((s) => !s.is_conversion_status && s.is_active) || statuses[0];
    await supabase.from('contacts').update({
      contact_type: 'lead',
      lead_status_id: defaultLeadStatus?.id || contact.lead_status_id,
      admission_date: null,
      updated_at: new Date().toISOString(),
    }).eq('id', contact.id);

    await supabase.from('conversion_history').insert({
      user_id: userId,
      contact_id: contact.id,
      previous_classification: 'customer',
      new_classification: 'lead',
      notes: `Reversed conversion: ${reason}`,
    });

    await logAudit(contact.id, 'CUSTOMER_CONVERSION_REVERSED', { contact_type: 'customer' }, { contact_type: 'lead', reason });
    setReverseConfirm(null);
    showToast('Student moved back to Active Leads with full history preserved.');
    await fetchAllData(userId);
  };

  const handleSaveContact = async (formData) => {
    const userId = session.user.id;
    const targetStatus = statuses.find((s) => s.id === formData.lead_status_id);
    const isAdmissionTarget = targetStatus?.is_conversion_status || targetStatus?.name.toLowerCase() === 'admission confirmed';

    if (editingContact) {
      // Check if transitioning from lead to Admission Confirmed
      if (editingContact.contact_type === 'lead' && isAdmissionTarget) {
        setConversionConfirm({
          contact: editingContact,
          targetStatusId: formData.lead_status_id,
          pendingFormData: formData,
        });
        setContactModalOpen(false);
        return;
      }

      const { error } = await supabase
        .from('contacts')
        .update({
          ...formData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingContact.id);

      if (error) {
        showToast(error.message, 'error');
        return;
      }
      await logAudit(editingContact.id, 'CONTACT_UPDATED', editingContact, formData);
      showToast('Contact updated successfully');
      setContactModalOpen(false);
      setEditingContact(null);
      await fetchAllData(userId);
    } else {
      // New lead creation
      const { data: inserted, error } = await supabase
        .from('contacts')
        .insert({
          ...formData,
          user_id: userId,
          contact_type: 'lead',
        })
        .select()
        .single();

      if (error) {
        showToast(error.message, 'error');
        return;
      }

      if (formData.latest_remark) {
        await supabase.from('followup_history').insert({
          user_id: userId,
          contact_id: inserted.id,
          interaction_type: 'Other',
          remarks: formData.latest_remark,
          new_status_id: formData.lead_status_id,
          next_followup_date: formData.next_followup_date || null,
        });
      }

      await logAudit(inserted.id, 'LEAD_CREATED', null, formData);
      setContactModalOpen(false);

      if (isAdmissionTarget) {
        setConversionConfirm({
          contact: inserted,
          targetStatusId: formData.lead_status_id,
          pendingFormData: null,
        });
      } else {
        showToast('New student lead added');
      }
      await fetchAllData(userId);
    }
  };

  const handleAddFollowup = async (contact, fuData) => {
    const userId = session.user.id;
    const targetStatus = statuses.find((s) => s.id === fuData.new_status_id);
    const isAdmissionTarget = targetStatus?.is_conversion_status || targetStatus?.name.toLowerCase() === 'admission confirmed';

    const { error } = await supabase.from('followup_history').insert({
      user_id: userId,
      contact_id: contact.id,
      interaction_type: fuData.interaction_type,
      interaction_date: new Date().toISOString(),
      remarks: fuData.remarks,
      previous_status_id: contact.lead_status_id,
      new_status_id: fuData.new_status_id || contact.lead_status_id,
      next_followup_date: fuData.next_followup_date || null,
    });

    if (error) {
      showToast(error.message, 'error');
      return;
    }

    const updatePayload = {
      latest_remark: fuData.remarks,
      lead_status_id: fuData.new_status_id || contact.lead_status_id,
      next_followup_date: fuData.next_followup_date || null,
      updated_at: new Date().toISOString(),
    };

    await supabase.from('contacts').update(updatePayload).eq('id', contact.id);
    setFollowupModalContact(null);

    if (contact.contact_type === 'lead' && isAdmissionTarget) {
      setConversionConfirm({
        contact: { ...contact, ...updatePayload },
        targetStatusId: fuData.new_status_id,
        pendingFormData: null,
      });
    } else {
      showToast('Follow-up interaction logged');
    }
    await fetchAllData(userId);
  };

  const handleQuickCompleteFollowup = async (contact) => {
    const userId = session.user.id;
    await supabase.from('followup_history').insert({
      user_id: userId,
      contact_id: contact.id,
      interaction_type: 'Call',
      remarks: 'Scheduled follow-up marked completed.',
      previous_status_id: contact.lead_status_id,
      new_status_id: contact.lead_status_id,
      next_followup_date: null,
    });
    await supabase
      .from('contacts')
      .update({ next_followup_date: null, updated_at: new Date().toISOString() })
      .eq('id', contact.id);
    showToast(`Follow-up marked completed for ${contact.name}`);
    await fetchAllData(userId);
  };

  const handleDeleteContact = async (contact) => {
    if (!window.confirm(`Permanently delete ${contact.name}? This action cannot be undone.`)) return;
    await supabase.from('contacts').delete().eq('id', contact.id);
    await logAudit(contact.id, 'CONTACT_DELETED', contact, null);
    if (selectedContactId === contact.id) setSelectedContactId(null);
    showToast('Record deleted');
    await fetchAllData(session.user.id);
  };

  // --- CSV EXPORT HELPER ---
  const exportToCSV = (rows, filename) => {
    if (!rows || rows.length === 0) {
      showToast('No records available to export', 'error');
      return;
    }
    const headers = [
      'Student Name', 'Classification', 'Primary Contact', 'WhatsApp Number', 'Email',
      'Category', 'Course', 'Lead Status', 'Next Follow-up Date', 'Admission Date', 'Latest Remark', 'Created Date'
    ];
    const csvRows = [
      headers.join(','),
      ...rows.map((r) => [
        `"${(r.name || '').replace(/"/g, '""')}"`,
        r.contact_type,
        `"${r.primary_contact || ''}"`,
        `"${r.whatsapp_number || ''}"`,
        `"${r.email || ''}"`,
        `"${getCategoryName(r.category_id).replace(/"/g, '""')}"`,
        `"${getCourseName(r.course_id).replace(/"/g, '""')}"`,
        `"${getStatusObj(r.lead_status_id).name.replace(/"/g, '""')}"`,
        r.next_followup_date || '',
        r.admission_date ? r.admission_date.split('T')[0] : '',
        `"${(r.latest_remark || '').replace(/"/g, '""')}"`,
        r.created_at ? r.created_at.split('T')[0] : '',
      ].join(','))
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}_${getTodayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} records to CSV`);
  };

  // --- FILTERED & SORTED CONTACTS ---
  const getFilteredList = (baseList, isCustomerList = false) => {
    let list = [...baseList];
    if (globalSearch.trim()) {
      const q = globalSearch.toLowerCase();
      list = list.filter(
        (c) =>
          (c.name || '').toLowerCase().includes(q) ||
          (c.primary_contact || '').toLowerCase().includes(q) ||
          (c.whatsapp_number || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q)
      );
    }
    if (filterCategory !== 'all') list = list.filter((c) => c.category_id === filterCategory);
    if (filterCourse !== 'all') list = list.filter((c) => c.course_id === filterCourse);
    if (!isCustomerList && filterStatus !== 'all') list = list.filter((c) => c.lead_status_id === filterStatus);
    if (!isCustomerList && filterFollowup !== 'all') {
      if (filterFollowup === 'today') list = list.filter((c) => c.next_followup_date === today);
      else if (filterFollowup === 'tomorrow') list = list.filter((c) => c.next_followup_date === tomorrow);
      else if (filterFollowup === 'week') list = list.filter((c) => c.next_followup_date && c.next_followup_date >= today && c.next_followup_date <= next7Days);
      else if (filterFollowup === 'overdue') list = list.filter((c) => c.next_followup_date && c.next_followup_date < today);
    }
    if (isCustomerList && filterAdmissionDate) {
      list = list.filter((c) => (c.admission_date || '').startsWith(filterAdmissionDate));
    }

    list.sort((a, b) => {
      let valA = a[sortBy] || '';
      let valB = b[sortBy] || '';
      if (sortBy === 'name') {
        valA = valA.toLowerCase();
        valB = valB.toLowerCase();
      }
      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  };

  // --- CONFIGURATION GUARD ---
  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl p-8">
          <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">Supabase Environment Variables Missing</h1>
          <p className="text-sm text-slate-600 mb-4">
            Connect your Supabase cloud database by adding these two environment variables in Vercel (or your local <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env</code> file):
          </p>
          <pre className="bg-slate-900 text-emerald-400 p-4 rounded-xl text-xs overflow-x-auto mb-4">
{`VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...`}
          </pre>
          <p className="text-xs text-slate-500">
            Redeploy your application on Vercel after saving the environment variables.
          </p>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  // --- AUTH SCREEN ---
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="mx-auto w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-600/30 mb-4">
            <GraduationCap className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-white">EduPulse CRM</h2>
          <p className="mt-2 text-sm text-slate-400">Personal Student Lead & Admission Management System</p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-6 shadow-2xl rounded-2xl sm:px-10">
            <h3 className="text-lg font-semibold text-slate-900 mb-6">
              {authMode === 'login' && 'Sign in to your CRM'}
              {authMode === 'signup' && 'Create your owner account'}
              {authMode === 'reset' && 'Reset your password'}
            </h3>

            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}
            {authMessage && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authMessage}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
                  />
                </div>
              </div>

              {authMode !== 'reset' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm transition disabled:opacity-50"
              >
                {authSubmitting
                  ? 'Please wait...'
                  : authMode === 'login'
                  ? 'Sign In'
                  : authMode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between text-xs text-slate-500 pt-4 border-t border-slate-100">
              {authMode === 'login' ? (
                <>
                  <button onClick={() => setAuthMode('signup')} className="text-blue-600 hover:underline font-medium">
                    First time? Create account
                  </button>
                  <button onClick={() => setAuthMode('reset')} className="hover:text-slate-800">
                    Forgot password?
                  </button>
                </>
              ) : (
                <button onClick={() => setAuthMode('login')} className="text-blue-600 hover:underline font-medium">
                  ← Back to Sign In
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- NAVIGATION ITEMS ---
  const navItems = [
    { id: 'dashboard', label: 'Home Dashboard', icon: LayoutDashboard },
    { id: 'leads', label: 'All Leads', icon: Users, badge: leads.length },
    { id: 'categories', label: 'Categories', icon: FolderKanban },
    { id: 'customers', label: 'Customers', icon: GraduationCap, badge: customers.length },
    { id: 'calendar', label: 'Follow-up Calendar', icon: CalendarIcon },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'statuses', label: 'Lead Status Management', icon: Tags },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const selectedContact = contacts.find((c) => c.id === selectedContactId);

  return (
    <div className="min-h-screen bg-slate-50 flex text-slate-900">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white transition-all ${
            toast.type === 'error' ? 'bg-red-600' : 'bg-slate-900'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Dark Navy Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 bg-slate-900 text-slate-200 flex flex-col transition-all duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${sidebarOpen ? 'w-64' : 'w-20'}`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            {sidebarOpen && (
              <div className="truncate">
                <div className="font-bold text-white text-base leading-tight">EduPulse CRM</div>
                <div className="text-[11px] text-slate-400">Admissions Cloud</div>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {sidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveNav(item.id);
                  setSelectedContactId(null);
                  setMobileMenuOpen(false);
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3 truncate">
                  <Icon className="w-5 h-5 shrink-0" />
                  {sidebarOpen && <span className="truncate">{item.label}</span>}
                </div>
                {sidebarOpen && item.badge !== undefined && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      active ? 'bg-blue-500 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800">
          {sidebarOpen && (
            <div className="px-3 py-2 mb-2 text-xs text-slate-400 truncate">
              {session.user.email}
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-red-500/10 hover:text-red-400 transition"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {sidebarOpen && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (activeNav === 'dashboard' && e.target.value.trim()) {
                    setActiveNav('leads');
                  }
                }}
                placeholder="Search student name, phone, WhatsApp, or email..."
                className="w-full pl-10 pr-4 py-2 bg-slate-100 border-transparent focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 rounded-xl text-sm outline-none transition"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => fetchAllData(session.user.id)}
              title="Sync Database"
              className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
            >
              <RefreshCw className={`w-4 h-4 ${dataLoading ? 'animate-spin text-blue-600' : ''}`} />
            </button>
            <button
              onClick={() => setImportModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium transition"
            >
              <Upload className="w-4 h-4" />
              <span>Import</span>
            </button>
            <button
              onClick={() => {
                setEditingContact(null);
                setContactModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Lead</span>
            </button>
          </div>
        </header>

        {/* Workspace Body */}
        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          {/* CONTACT PROFILE VIEW */}
          {selectedContact ? (
            <ContactProfileView
              contact={selectedContact}
              followups={followups.filter((f) => f.contact_id === selectedContact.id)}
              conversions={conversions.filter((c) => c.contact_id === selectedContact.id)}
              getCategoryName={getCategoryName}
              getCourseName={getCourseName}
              getStatusObj={getStatusObj}
              onBack={() => setSelectedContactId(null)}
              onEdit={() => {
                setEditingContact(selectedContact);
                setContactModalOpen(true);
              }}
              onAddFollowup={() => setFollowupModalContact(selectedContact)}
              onReverseConversion={() => setReverseConfirm(selectedContact)}
              onCopy={copyToClipboard}
              copiedKey={copiedKey}
            />
          ) : (
            <>
              {/* 1. HOME DASHBOARD */}
              {activeNav === 'dashboard' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h1 className="text-2xl font-bold text-slate-900">Home Dashboard</h1>
                      <p className="text-sm text-slate-500">Live overview of student enquiries, follow-ups, and conversions</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => exportToCSV(todaysFollowups, 'todays_followups')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="w-3.5 h-3.5" /> Today's CSV
                      </button>
                      <button
                        onClick={() => exportToCSV(overdueFollowups, 'overdue_followups')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="w-3.5 h-3.5" /> Overdue CSV
                      </button>
                    </div>
                  </div>

                  {/* KPI Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                    <StatCard label="Total Leads" value={leads.length} icon={Users} color="blue" />
                    <StatCard label="Total Customers" value={customers.length} icon={GraduationCap} color="emerald" />
                    <StatCard label="Today's Follow-ups" value={todaysFollowups.length} icon={Clock} color="amber" />
                    <StatCard label="Overdue Follow-ups" value={overdueFollowups.length} icon={AlertCircle} color="red" />
                    <StatCard label="Upcoming (7 Days)" value={upcoming7DayFollowups.length} icon={CalendarIcon} color="indigo" />
                    <StatCard label="Conversion Rate" value={conversionRate} icon={ArrowUpRight} color="emerald" />
                  </div>

                  {/* Overdue Follow-ups Alert Section */}
                  {overdueFollowups.length > 0 && (
                    <FollowupTableCard
                      title="Overdue Follow-ups"
                      subtitle="Immediate action required — scheduled dates have passed"
                      badgeColor="red"
                      rows={overdueFollowups}
                      getCategoryName={getCategoryName}
                      getCourseName={getCourseName}
                      getStatusObj={getStatusObj}
                      onView={(c) => setSelectedContactId(c.id)}
                      onEdit={(c) => {
                        setEditingContact(c);
                        setContactModalOpen(true);
                      }}
                      onComplete={handleQuickCompleteFollowup}
                      onSchedule={(c) => setFollowupModalContact(c)}
                    />
                  )}

                  {/* Today's Follow-ups Section */}
                  <FollowupTableCard
                    title="Today's Follow-ups"
                    subtitle={`All contacts scheduled for ${formatDateDisplay(today)}`}
                    badgeColor="amber"
                    rows={todaysFollowups}
                    emptyMessage="No follow-ups scheduled for today. You're all caught up!"
                    getCategoryName={getCategoryName}
                    getCourseName={getCourseName}
                    getStatusObj={getStatusObj}
                    onView={(c) => setSelectedContactId(c.id)}
                    onEdit={(c) => {
                      setEditingContact(c);
                      setContactModalOpen(true);
                    }}
                    onComplete={handleQuickCompleteFollowup}
                    onSchedule={(c) => setFollowupModalContact(c)}
                  />

                  {/* Upcoming Follow-ups (Next 7 Days) */}
                  <UpcomingSection
                    leads={leads}
                    today={today}
                    tomorrow={tomorrow}
                    next7Days={next7Days}
                    getCategoryName={getCategoryName}
                    getCourseName={getCourseName}
                    getStatusObj={getStatusObj}
                    onView={(c) => setSelectedContactId(c.id)}
                    onSchedule={(c) => setFollowupModalContact(c)}
                  />
                </div>
              )}

              {/* 2. ALL LEADS */}
              {activeNav === 'leads' && (
                <LeadsOrCustomersView
                  title="All Student Leads"
                  subtitle="Manage enquiries across all engineering categories"
                  isCustomer={false}
                  records={getFilteredList(leads, false)}
                  categories={categories}
                  courses={courses}
                  statuses={statuses}
                  filterCategory={filterCategory}
                  setFilterCategory={setFilterCategory}
                  filterCourse={filterCourse}
                  setFilterCourse={setFilterCourse}
                  filterStatus={filterStatus}
                  setFilterStatus={setFilterStatus}
                  filterFollowup={filterFollowup}
                  setFilterFollowup={setFilterFollowup}
                  sortBy={sortBy}
                  setSortBy={setSortBy}
                  sortDir={sortDir}
                  setSortDir={setSortDir}
                  page={page}
                  setPage={setPage}
                  pageSize={pageSize}
                  getCategoryName={getCategoryName}
                  getCourseName={getCourseName}
                  getStatusObj={getStatusObj}
                  onView={(c) => setSelectedContactId(c.id)}
                  onEdit={(c) => {
                    setEditingContact(c);
                    setContactModalOpen(true);
                  }}
                  onFollowup={(c) => setFollowupModalContact(c)}
                  onDelete={handleDeleteContact}
                  onExport={() => exportToCSV(getFilteredList(leads, false), 'student_leads')}
                  onCopy={copyToClipboard}
                />
              )}

              {/* 3. CATEGORIES */}
              {activeNav === 'categories' && (
                <CategoriesView
                  categories={categories}
                  leads={leads}
                  customers={customers}
                  userId={session.user.id}
                  onRefresh={() => fetchAllData(session.user.id)}
                  onSelectCategoryLeads={(catId) => {
                    setFilterCategory(catId);
                    setActiveNav('leads');
                  }}
                  onExportCategory={(cat) =>
                    exportToCSV(
                      leads.filter((l) => l.category_id === cat.id),
                      `leads_${cat.name.toLowerCase().replace(/\s+/g, '_')}`
                    )
                  }
                  showToast={showToast}
                />
              )}

              {/* 4. CUSTOMERS */}
              {activeNav === 'customers' && (
                <LeadsOrCustomersView
                  title="Enrolled Customers"
                  subtitle="Students who have confirmed admission across engineering courses"
                  isCustomer={true}
                  records={getFilteredList(customers, true)}
                  categories={categories}
                  courses={courses}
                  statuses={statuses}
                  filterCategory={filterCategory}
                  setFilterCategory={setFilterCategory}
                  filterCourse={filterCourse}
                  setFilterCourse={setFilterCourse}
                  filterAdmissionDate={filterAdmissionDate}
                  setFilterAdmissionDate={setFilterAdmissionDate}
                  sortBy={sortBy}
                  setSortBy={setSortBy}
                  sortDir={sortDir}
                  setSortDir={setSortDir}
                  page={page}
                  setPage={setPage}
                  pageSize={pageSize}
                  getCategoryName={getCategoryName}
                  getCourseName={getCourseName}
                  getStatusObj={getStatusObj}
                  onView={(c) => setSelectedContactId(c.id)}
                  onEdit={(c) => {
                    setEditingContact(c);
                    setContactModalOpen(true);
                  }}
                  onFollowup={(c) => setFollowupModalContact(c)}
                  onReverse={(c) => setReverseConfirm(c)}
                  onExport={() => exportToCSV(getFilteredList(customers, true), 'enrolled_customers')}
                  onCopy={copyToClipboard}
                />
              )}

              {/* 5. FOLLOW-UP CALENDAR */}
              {activeNav === 'calendar' && (
                <CalendarView
                  leads={leads}
                  today={today}
                  calView={calView}
                  setCalView={setCalView}
                  calDate={calDate}
                  setCalDate={setCalDate}
                  selectedCalDay={selectedCalDay}
                  setSelectedCalDay={setSelectedCalDay}
                  getCategoryName={getCategoryName}
                  getCourseName={getCourseName}
                  getStatusObj={getStatusObj}
                  onView={(c) => setSelectedContactId(c.id)}
                  onReschedule={(c) => setFollowupModalContact(c)}
                />
              )}

              {/* 6. COURSES */}
              {activeNav === 'courses' && (
                <CoursesView
                  courses={courses}
                  categories={categories}
                  contacts={contacts}
                  userId={session.user.id}
                  onRefresh={() => fetchAllData(session.user.id)}
                  onExportCourse={(course) =>
                    exportToCSV(
                      customers.filter((c) => c.course_id === course.id),
                      `students_${course.name.toLowerCase().replace(/\s+/g, '_')}`
                    )
                  }
                  showToast={showToast}
                />
              )}

              {/* 7. LEAD STATUS MANAGEMENT */}
              {activeNav === 'statuses' && (
                <LeadStatusesView
                  statuses={statuses}
                  contacts={contacts}
                  userId={session.user.id}
                  onRefresh={() => fetchAllData(session.user.id)}
                  showToast={showToast}
                />
              )}

              {/* 8. SETTINGS */}
              {activeNav === 'settings' && (
                <SettingsView
                  session={session}
                  contacts={contacts}
                  leads={leads}
                  customers={customers}
                  auditLogs={auditLogs}
                  onExportAll={() => exportToCSV(contacts, 'full_crm_backup')}
                  onOpenImport={() => setImportModalOpen(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* ADD / EDIT CONTACT MODAL */}
      {contactModalOpen && (
        <ContactFormModal
          contact={editingContact}
          categories={categories.filter((c) => c.is_active || c.id === editingContact?.category_id)}
          courses={courses}
          statuses={statuses.filter((s) => s.is_active || s.id === editingContact?.lead_status_id)}
          existingContacts={contacts}
          onClose={() => {
            setContactModalOpen(false);
            setEditingContact(null);
          }}
          onSave={handleSaveContact}
        />
      )}

      {/* ADD / RESCHEDULE FOLLOW-UP MODAL */}
      {followupModalContact && (
        <FollowupModal
          contact={followupModalContact}
          statuses={statuses.filter((s) => s.is_active)}
          onClose={() => setFollowupModalContact(null)}
          onSave={(data) => handleAddFollowup(followupModalContact, data)}
        />
      )}

      {/* ADMISSION CONFIRMATION DIALOG */}
      {conversionConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">
              Has this student successfully completed admission?
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              Confirming admission for <strong>{conversionConfirm.contact.name}</strong> will move their record from Active Leads to <strong>Customers</strong> while preserving their unique ID, enrolled course, and complete follow-up history.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setConversionConfirm(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const { contact, targetStatusId, pendingFormData } = conversionConfirm;
                  setConversionConfirm(null);
                  await executeConversionToCustomer(contact.id, targetStatusId, 'Admission Confirmed', pendingFormData);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
              >
                Confirm Admission
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REVERSE CONVERSION MODAL */}
      {reverseConfirm && (
        <ReverseConversionModal
          contact={reverseConfirm}
          onClose={() => setReverseConfirm(null)}
          onConfirm={(reason) => handleReverseConversion(reverseConfirm, reason)}
        />
      )}

      {/* CSV IMPORT MODAL */}
      {importModalOpen && (
        <CsvImportModal
          categories={categories}
          courses={courses}
          statuses={statuses}
          existingContacts={contacts}
          userId={session.user.id}
          onClose={() => setImportModalOpen(false)}
          onImported={async (count) => {
            setImportModalOpen(false);
            showToast(`Successfully imported ${count} student contacts`);
            await fetchAllData(session.user.id);
          }}
        />
      )}
    </div>
  );
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

function StatCard({ label, value, icon: Icon, color }) {
  const styles = {
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
    indigo: 'bg-indigo-50 text-indigo-600',
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${styles[color]}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="text-2xl font-bold text-slate-900">{value}</div>
    </div>
  );
}

function FollowupTableCard({
  title, subtitle, badgeColor, rows, emptyMessage,
  getCategoryName, getCourseName, getStatusObj,
  onView, onEdit, onComplete, onSchedule
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                badgeColor === 'red' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
              }`}
            >
              {rows.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">{emptyMessage}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Category & Course</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Follow-up Date</th>
                <th className="py-3 px-4">Latest Remark</th>
                <th className="py-3 px-4 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((c) => {
                const st = getStatusObj(c.lead_status_id);
                return (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <button onClick={() => onView(c)} className="hover:text-blue-600 text-left">
                        {c.name}
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs font-medium text-slate-800">{getCategoryName(c.category_id)}</div>
                      <div className="text-xs text-slate-500">{getCourseName(c.course_id)}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-medium text-slate-800">{c.primary_contact || '—'}</div>
                      {c.whatsapp_number && <div className="text-emerald-600">WA: {c.whatsapp_number}</div>}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-white"
                        style={{ backgroundColor: st.color }}
                      >
                        {st.name}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      <span className={badgeColor === 'red' ? 'text-red-600 font-semibold' : 'text-amber-700 font-semibold'}>
                        {formatDateDisplay(c.next_followup_date)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {c.latest_remark || '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {c.primary_contact && (
                          <a
                            href={`tel:${cleanPhone(c.primary_contact)}`}
                            title="Call"
                            className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {(c.whatsapp_number || c.primary_contact) && (
                          <a
                            href={`https://wa.me/${cleanWhatsApp(c.whatsapp_number || c.primary_contact)}`}
                            target="_blank"
                            rel="noreferrer"
                            title="Open WhatsApp"
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => onView(c)}
                          title="View Details"
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onEdit(c)}
                          title="Edit Contact"
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onComplete(c)}
                          title="Mark Follow-up Completed"
                          className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onSchedule(c)}
                          title="Schedule Next Follow-up"
                          className="p-1.5 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function UpcomingSection({
  leads, today, tomorrow, next7Days,
  getCategoryName, getCourseName, getStatusObj, onView, onSchedule
}) {
  const [tab, setTab] = useState('week');

  const filtered = useMemo(() => {
    if (tab === 'today') return leads.filter((c) => c.next_followup_date === today);
    if (tab === 'tomorrow') return leads.filter((c) => c.next_followup_date === tomorrow);
    if (tab === 'overdue') return leads.filter((c) => c.next_followup_date && c.next_followup_date < today);
    return leads.filter((c) => c.next_followup_date && c.next_followup_date >= today && c.next_followup_date <= next7Days);
  }, [leads, tab, today, tomorrow, next7Days]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Follow-up Schedule Filter</h2>
          <p className="text-xs text-slate-500">Quickly switch between Today, Tomorrow, This Week, and Overdue</p>
        </div>
        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
          {[
            { id: 'today', label: 'Today' },
            { id: 'tomorrow', label: 'Tomorrow' },
            { id: 'week', label: 'Next 7 Days' },
            { id: 'overdue', label: 'Overdue' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                tab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">No follow-ups in this timeframe.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((c) => {
            const st = getStatusObj(c.lead_status_id);
            return (
              <div key={c.id} className="border border-slate-200 rounded-xl p-4 hover:border-blue-300 transition">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <button onClick={() => onView(c)} className="font-semibold text-sm text-slate-900 hover:text-blue-600 text-left">
                    {c.name}
                  </button>
                  <span
                    className="text-[11px] font-medium px-2 py-0.5 rounded-full text-white shrink-0"
                    style={{ backgroundColor: st.color }}
                  >
                    {st.name}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mb-2">
                  {getCategoryName(c.category_id)} • {getCourseName(c.course_id)}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="font-medium text-amber-700">{formatDateDisplay(c.next_followup_date)}</span>
                  <button onClick={() => onSchedule(c)} className="text-blue-600 hover:underline font-medium">
                    Log / Reschedule
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LeadsOrCustomersView({
  title, subtitle, isCustomer, records, categories, courses, statuses,
  filterCategory, setFilterCategory, filterCourse, setFilterCourse,
  filterStatus, setFilterStatus, filterFollowup, setFilterFollowup,
  filterAdmissionDate, setFilterAdmissionDate,
  sortBy, setSortBy, sortDir, setSortDir,
  page, setPage, pageSize,
  getCategoryName, getCourseName, getStatusObj,
  onView, onEdit, onFollowup, onDelete, onReverse, onExport, onCopy
}) {
  const totalPages = Math.max(1, Math.ceil(records.length / pageSize));
  const paginated = records.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500">{subtitle} ({records.length} total)</p>
        </div>
        <button
          onClick={onExport}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={filterCategory}
          onChange={(e) => { setFilterCategory(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          value={filterCourse}
          onChange={(e) => { setFilterCourse(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
        >
          <option value="all">All Courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        {!isCustomer ? (
          <>
            <select
              value={filterStatus}
              onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="all">All Lead Statuses</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>

            <select
              value={filterFollowup}
              onChange={(e) => { setFilterFollowup(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="all">All Follow-up Dates</option>
              <option value="today">Today</option>
              <option value="tomorrow">Tomorrow</option>
              <option value="week">Next 7 Days</option>
              <option value="overdue">Overdue</option>
            </select>
          </>
        ) : (
          <input
            type="date"
            value={filterAdmissionDate}
            onChange={(e) => { setFilterAdmissionDate(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          />
        )}

        <div className="flex gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="updated_at">Sort: Last Updated</option>
            <option value="created_at">Sort: Created Date</option>
            <option value="name">Sort: Name</option>
            {!isCustomer && <option value="next_followup_date">Sort: Next Follow-up</option>}
            {isCustomer && <option value="admission_date">Sort: Admission Date</option>}
          </select>
          <button
            onClick={() => setSortDir(sortDir === 'asc' ? 'desc' : 'asc')}
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="Toggle Sort Direction"
          >
            <ArrowUpDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Phone / WhatsApp</th>
                <th className="py-3 px-4">Category & Course</th>
                <th className="py-3 px-4">{isCustomer ? 'Admission Date' : 'Lead Status'}</th>
                <th className="py-3 px-4">{isCustomer ? 'Remarks' : 'Next Follow-up'}</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No matching records found.
                  </td>
                </tr>
              ) : (
                paginated.map((c) => {
                  const st = getStatusObj(c.lead_status_id);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4">
                        <button onClick={() => onView(c)} className="font-semibold text-slate-900 hover:text-blue-600 text-left">
                          {c.name}
                        </button>
                        {c.email && (
                          <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <span>{c.email}</span>
                            <button onClick={() => onCopy(c.email, `email-${c.id}`)} className="text-slate-400 hover:text-slate-700">
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs space-y-1">
                        {c.primary_contact && (
                          <div className="flex items-center gap-1.5 font-medium text-slate-800">
                            <span>{c.primary_contact}</span>
                            <button onClick={() => onCopy(c.primary_contact, `ph-${c.id}`)} className="text-slate-400 hover:text-slate-700">
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                        {c.whatsapp_number && (
                          <div className="text-emerald-600">WA: {c.whatsapp_number}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-semibold text-slate-800">{getCategoryName(c.category_id)}</div>
                        <div className="text-xs text-slate-500">{getCourseName(c.course_id)}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        {isCustomer ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                            {formatDateDisplay(c.admission_date)}
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-white"
                            style={{ backgroundColor: st.color }}
                          >
                            {st.name}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                        {isCustomer ? (
                          c.latest_remark || '—'
                        ) : (
                          <div>
                            <div className="font-medium text-slate-800">{formatDateDisplay(c.next_followup_date)}</div>
                            <div className="text-slate-500 truncate">{c.latest_remark || ''}</div>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {c.primary_contact && (
                            <a
                              href={`tel:${cleanPhone(c.primary_contact)}`}
                              title="Call"
                              className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100"
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {(c.whatsapp_number || c.primary_contact) && (
                            <a
                              href={`https://wa.me/${cleanWhatsApp(c.whatsapp_number || c.primary_contact)}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Open WhatsApp"
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            onClick={() => onFollowup(c)}
                            title="Log Interaction / Schedule Follow-up"
                            className="p-1.5 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onEdit(c)}
                            title="Edit"
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {isCustomer && onReverse && (
                            <button
                              onClick={() => onReverse(c)}
                              title="Reverse Conversion / Cancel Admission"
                              className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!isCustomer && onDelete && (
                            <button
                              onClick={() => onDelete(c)}
                              title="Delete Lead"
                              className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page {page} of {totalPages} ({records.length} records)
            </span>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={page === totalPages}
                onClick={() => setPage(page + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ContactProfileView({
  contact, followups, conversions,
  getCategoryName, getCourseName, getStatusObj,
  onBack, onEdit, onAddFollowup, onReverseConversion, onCopy, copiedKey
}) {
  const status = getStatusObj(contact.lead_status_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ChevronLeft className="w-4 h-4" /> Back to list
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {contact.primary_contact && (
            <a
              href={`tel:${cleanPhone(contact.primary_contact)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 text-blue-700 text-sm font-medium hover:bg-blue-100"
            >
              <Phone className="w-4 h-4" /> Call
            </a>
          )}
          {(contact.whatsapp_number || contact.primary_contact) && (
            <a
              href={`https://wa.me/${cleanWhatsApp(contact.whatsapp_number || contact.primary_contact)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-sm font-medium hover:bg-emerald-100"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </a>
          )}
          <button
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Edit2 className="w-4 h-4" /> Edit Profile
          </button>
          <button
            onClick={onAddFollowup}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Log Follow-up
          </button>
          {contact.contact_type === 'customer' && (
            <button
              onClick={onReverseConversion}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 text-red-700 text-sm font-medium hover:bg-red-100"
            >
              <RotateCcw className="w-4 h-4" /> Reverse Conversion
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Details Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`text-xs font-bold uppercase px-2.5 py-0.5 rounded-full ${
                  contact.contact_type === 'customer' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                }`}
              >
                {contact.contact_type}
              </span>
              <span
                className="text-xs font-medium px-2.5 py-0.5 rounded-full text-white"
                style={{ backgroundColor: status.color }}
              >
                {status.name}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">{contact.name}</h1>
            <p className="text-xs text-slate-400 font-mono mt-1">ID: {contact.id}</p>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Primary Phone</span>
              <div className="flex items-center gap-1.5 font-medium">
                <span>{contact.primary_contact || '—'}</span>
                {contact.primary_contact && (
                  <button onClick={() => onCopy(contact.primary_contact, 'p1')} className="text-slate-400 hover:text-slate-700">
                    {copiedKey === 'p1' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">WhatsApp</span>
              <span className="font-medium text-emerald-700">{contact.whatsapp_number || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Email</span>
              <div className="flex items-center gap-1.5 font-medium">
                <span>{contact.email || '—'}</span>
                {contact.email && (
                  <button onClick={() => onCopy(contact.email, 'em1')} className="text-slate-400 hover:text-slate-700">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Category</span>
              <span className="font-medium">{getCategoryName(contact.category_id)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Course</span>
              <span className="font-medium text-right">{getCourseName(contact.course_id)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Next Follow-up</span>
              <span className="font-semibold text-amber-700">{formatDateDisplay(contact.next_followup_date)}</span>
            </div>
            {contact.admission_date && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Admission Date</span>
                <span className="font-semibold text-emerald-700">{formatDateDisplay(contact.admission_date)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100">
              <span>Created: {formatDateDisplay(contact.created_at)}</span>
              <span>Updated: {formatDateDisplay(contact.updated_at)}</span>
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-4">
            <div className="text-xs font-semibold text-slate-500 uppercase mb-1">Latest Remark</div>
            <p className="text-sm text-slate-800 whitespace-pre-wrap">{contact.latest_remark || 'No remarks yet.'}</p>
          </div>
        </div>

        {/* Right Chronological Interaction History */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Follow-up Interaction History</h2>
                <p className="text-xs text-slate-500">Immutable chronological log of all calls, messages, and status updates</p>
              </div>
              <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">
                {followups.length} entries
              </span>
            </div>

            {followups.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No follow-up interactions logged yet.</p>
            ) : (
              <div className="space-y-4">
                {followups.map((f) => {
                  const newSt = f.new_status_id ? getStatusObj(f.new_status_id) : null;
                  return (
                    <div key={f.id} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-800 text-xs font-semibold">
                            {f.interaction_type}
                          </span>
                          <span className="text-xs text-slate-500">
                            {new Date(f.interaction_date).toLocaleString('en-IN', {
                              day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                            })}
                          </span>
                        </div>
                        {newSt && (
                          <span
                            className="text-[11px] font-medium px-2 py-0.5 rounded-full text-white"
                            style={{ backgroundColor: newSt.color }}
                          >
                            Status: {newSt.name}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-800 whitespace-pre-wrap">{f.remarks}</p>
                      {f.next_followup_date && (
                        <div className="mt-2 text-xs text-amber-700 font-medium">
                          Scheduled Next Follow-up: {formatDateDisplay(f.next_followup_date)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {conversions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h3 className="text-base font-bold text-slate-900 mb-3">Conversion Audit Trail</h3>
              <div className="space-y-2">
                {conversions.map((cv) => (
                  <div key={cv.id} className="text-xs p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 flex items-center justify-between">
                    <div>
                      <span className="font-semibold uppercase">{cv.previous_classification} → {cv.new_classification}</span>
                      {cv.notes && <span className="text-slate-600 ml-2">({cv.notes})</span>}
                    </div>
                    <span className="text-slate-500">{formatDateDisplay(cv.conversion_date)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ContactFormModal({ contact, categories, courses, statuses, existingContacts, onClose, onSave }) {
  const [name, setName] = useState(contact?.name || '');
  const [primaryContact, setPrimaryContact] = useState(contact?.primary_contact || '');
  const [whatsappNumber, setWhatsappNumber] = useState(contact?.whatsapp_number || '');
  const [email, setEmail] = useState(contact?.email || '');
  const [categoryId, setCategoryId] = useState(contact?.category_id || categories[0]?.id || '');
  const [courseId, setCourseId] = useState(contact?.course_id || '');
  const [leadStatusId, setLeadStatusId] = useState(contact?.lead_status_id || statuses[0]?.id || '');
  const [nextFollowupDate, setNextFollowupDate] = useState(contact?.next_followup_date || getTodayStr());
  const [latestRemark, setLatestRemark] = useState(contact?.latest_remark || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredCourses = useMemo(
    () => courses.filter((c) => (c.is_active || c.id === courseId) && (!categoryId || c.category_ids.includes(categoryId))),
    [courses, categoryId, courseId]
  );

  const duplicateMatch = useMemo(() => {
    const clean = cleanPhone(primaryContact);
    if (clean.length < 7) return null;
    return existingContacts.find(
      (c) => c.id !== contact?.id && cleanPhone(c.primary_contact) === clean
    );
  }, [primaryContact, existingContacts, contact?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Student Name is required.');
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (primaryContact && cleanPhone(primaryContact).length < 7) {
      setError('Please enter a valid phone number.');
      return;
    }
    setSaving(true);
    await onSave({
      name: name.trim(),
      primary_contact: primaryContact.trim(),
      whatsapp_number: whatsappNumber.trim() || primaryContact.trim(),
      email: email.trim(),
      category_id: categoryId || null,
      course_id: courseId || null,
      lead_status_id: leadStatusId || null,
      next_followup_date: nextFollowupDate || null,
      latest_remark: latestRemark.trim(),
    });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
          <h3 className="text-lg font-bold text-slate-900">{contact ? 'Edit Contact' : 'Add New Student Lead'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {duplicateMatch && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Warning: Phone number already exists for <strong>{duplicateMatch.name}</strong> ({duplicateMatch.contact_type}). You can still save if intentional.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Kulkarni"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Contact Number</label>
              <input
                type="tel"
                value={primaryContact}
                onChange={(e) => setPrimaryContact(e.target.value)}
                placeholder="+91 9876543210"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Number</label>
              <input
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="Same as primary if blank"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Engineering Category</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setCourseId('');
                }}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Select Course</option>
                {filteredCourses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Status</label>
              <select
                value={leadStatusId}
                onChange={(e) => setLeadStatusId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Next Follow-up Date</label>
              <input
                type="date"
                value={nextFollowupDate}
                onChange={(e) => setNextFollowupDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Remark / Enquiry Notes</label>
            <textarea
              rows={3}
              value={latestRemark}
              onChange={(e) => setLatestRemark(e.target.value)}
              placeholder="Initial enquiry notes, batch preference, fee discussion..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-600 outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50"
            >
              {saving ? 'Saving...' : contact ? 'Save Changes' : 'Save Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FollowupModal({ contact, statuses, onClose, onSave }) {
  const [interactionType, setInteractionType] = useState('Call');
  const [newStatusId, setNewStatusId] = useState(contact.lead_status_id || '');
  const [nextFollowupDate, setNextFollowupDate] = useState(addDaysStr(2));
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!remarks.trim()) return;
    setSaving(true);
    await onSave({
      interaction_type: interactionType,
      new_status_id: newStatusId,
      next_followup_date: nextFollowupDate,
      remarks: remarks.trim(),
    });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Log Follow-up Interaction</h3>
            <p className="text-xs text-slate-500">Student: {contact.name}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Interaction Type</label>
              <select
                value={interactionType}
                onChange={(e) => setInteractionType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="Call">Call</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Email">Email</option>
                <option value="Meeting">Meeting</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Updated Lead Status</label>
              <select
                value={newStatusId}
                onChange={(e) => setNewStatusId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Next Follow-up Date</label>
            <input
              type="date"
              value={nextFollowupDate}
              onChange={(e) => setNextFollowupDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Discussion Notes *</label>
            <textarea
              required
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Summarize the conversation..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
            >
              {saving ? 'Saving...' : 'Save Interaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ReverseConversionModal({ contact, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  return (
    <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <h3 className="text-lg font-bold text-slate-900 mb-2">Reverse Admission Conversion</h3>
        <p className="text-sm text-slate-600 mb-4">
          Move <strong>{contact.name}</strong> back to Active Leads without losing any follow-up history. Please record the reason for the audit log:
        </p>
        <textarea
          rows={3}
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Admission cancelled by student / Incorrect status selected"
          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm mb-4"
        />
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Cancel</button>
          <button
            disabled={!reason.trim()}
            onClick={() => onConfirm(reason.trim())}
            className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold disabled:opacity-50"
          >
            Confirm Reversal
          </button>
        </div>
      </div>
    </div>
  );
}

function CategoriesView({ categories, leads, customers, userId, onRefresh, onSelectCategoryLeads, onExportCategory, showToast }) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const { error } = await supabase.from('categories').insert({ user_id: userId, name: newName.trim(), is_active: true });
    if (error) return showToast(error.message, 'error');
    setNewName('');
    showToast('Category added');
    onRefresh();
  };

  const handleUpdate = async (id) => {
    if (!editName.trim()) return;
    await supabase.from('categories').update({ name: editName.trim(), updated_at: new Date().toISOString() }).eq('id', id);
    setEditingId(null);
    showToast('Category updated');
    onRefresh();
  };

  const toggleActive = async (cat) => {
    await supabase.from('categories').update({ is_active: !cat.is_active }).eq('id', cat.id);
    showToast(`Category ${cat.is_active ? 'deactivated' : 'activated'}`);
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Engineering Categories</h1>
        <p className="text-sm text-slate-500">Add, rename, or deactivate dynamic student categories</p>
      </div>

      <form onSubmit={handleAdd} className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-3 max-w-xl">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New engineering category name..."
          className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
        />
        <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">
          Add Category
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map((cat) => {
          const leadCount = leads.filter((l) => l.category_id === cat.id).length;
          const custCount = customers.filter((c) => c.category_id === cat.id).length;
          return (
            <div key={cat.id} className={`bg-white rounded-2xl border p-5 ${cat.is_active ? 'border-slate-200' : 'border-slate-200 opacity-60'}`}>
              <div className="flex items-start justify-between gap-3 mb-4">
                {editingId === cat.id ? (
                  <div className="flex-1 flex gap-2">
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
                    />
                    <button onClick={() => handleUpdate(cat.id)} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold">
                      Save
                    </button>
                  </div>
                ) : (
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{cat.name}</h3>
                    <span className={`inline-block mt-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${cat.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {cat.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => { setEditingId(cat.id); setEditName(cat.name); }}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                    title="Rename"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => toggleActive(cat)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                  >
                    {cat.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                <div className="space-x-3 text-slate-600">
                  <span><strong>{leadCount}</strong> Active Leads</span>
                  <span><strong>{custCount}</strong> Customers</span>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => onExportCategory(cat)} className="text-slate-600 hover:text-slate-900 font-medium">
                    Export CSV
                  </button>
                  <button onClick={() => onSelectCategoryLeads(cat.id)} className="text-blue-600 hover:underline font-semibold">
                    View Leads →
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CoursesView({ courses, categories, contacts, userId, onRefresh, onExportCourse, showToast }) {
  const [name, setName] = useState('');
  const [selectedCats, setSelectedCats] = useState([]);
  const [editingCourse, setEditingCourse] = useState(null);

  const toggleCat = (id) => {
    setSelectedCats((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingCourse) {
      await supabase.from('courses').update({ name: name.trim(), updated_at: new Date().toISOString() }).eq('id', editingCourse.id);
      await supabase.from('course_categories').delete().eq('course_id', editingCourse.id);
      if (selectedCats.length > 0) {
        await supabase.from('course_categories').insert(selectedCats.map((cid) => ({ course_id: editingCourse.id, category_id: cid })));
      }
      setEditingCourse(null);
      showToast('Course updated');
    } else {
      const { data: created } = await supabase.from('courses').insert({ user_id: userId, name: name.trim(), is_active: true }).select().single();
      if (created && selectedCats.length > 0) {
        await supabase.from('course_categories').insert(selectedCats.map((cid) => ({ course_id: created.id, category_id: cid })));
      }
      showToast('Course added');
    }
    setName('');
    setSelectedCats([]);
    onRefresh();
  };

  const handleDelete = async (course) => {
    const inUse = contacts.some((c) => c.course_id === course.id);
    if (inUse) {
      showToast('Cannot delete course because it is assigned to existing contacts. Deactivate it instead.', 'error');
      return;
    }
    await supabase.from('courses').delete().eq('id', course.id);
    showToast('Course deleted');
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Course Management</h1>
        <p className="text-sm text-slate-500">Associate courses with one or more engineering categories</p>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Course title (e.g. PLC & SCADA Automation)"
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
          />
          <button type="submit" className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">
            {editingCourse ? 'Update Course' : 'Add Course'}
          </button>
          {editingCourse && (
            <button
              type="button"
              onClick={() => { setEditingCourse(null); setName(''); setSelectedCats([]); }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm"
            >
              Cancel
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="text-xs font-semibold text-slate-500 py-1">Link Categories:</span>
          {categories.map((cat) => (
            <button
              type="button"
              key={cat.id}
              onClick={() => toggleCat(cat.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                selectedCats.includes(cat.id)
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <th className="py-3 px-4">Course Name</th>
              <th className="py-3 px-4">Linked Categories</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {courses.map((c) => (
              <tr key={c.id}>
                <td className="py-3.5 px-4 font-semibold text-slate-900">{c.name}</td>
                <td className="py-3.5 px-4">
                  <div className="flex flex-wrap gap-1">
                    {c.category_ids.map((cid) => {
                      const cat = categories.find((x) => x.id === cid);
                      return cat ? (
                        <span key={cid} className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                          {cat.name}
                        </span>
                      ) : null;
                    })}
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${c.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {c.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right space-x-2">
                  <button onClick={() => onExportCourse(c)} className="text-xs text-slate-600 hover:underline">
                    Export Students
                  </button>
                  <button
                    onClick={() => {
                      setEditingCourse(c);
                      setName(c.name);
                      setSelectedCats(c.category_ids);
                    }}
                    className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={async () => {
                      await supabase.from('courses').update({ is_active: !c.is_active }).eq('id', c.id);
                      onRefresh();
                    }}
                    className="text-xs px-2.5 py-1 rounded-lg border border-slate-200"
                  >
                    {c.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button onClick={() => handleDelete(c)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LeadStatusesView({ statuses, userId, onRefresh, showToast }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3B82F6');

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    await supabase.from('lead_statuses').insert({
      user_id: userId,
      name: name.trim(),
      color,
      sort_order: statuses.length + 1,
      is_active: true,
      is_conversion_status: false,
    });
    setName('');
    showToast('Custom status added');
    onRefresh();
  };

  const moveOrder = async (index, dir) => {
    const swapIdx = index + dir;
    if (swapIdx < 0 || swapIdx >= statuses.length) return;
    const a = statuses[index];
    const b = statuses[swapIdx];
    await Promise.all([
      supabase.from('lead_statuses').update({ sort_order: b.sort_order }).eq('id', a.id),
      supabase.from('lead_statuses').update({ sort_order: a.sort_order }).eq('id', b.id),
    ]);
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lead Status Management</h1>
        <p className="text-sm text-slate-500">
          Customize pipeline stages, badge colors, and sort order. Selecting <strong>Admission Confirmed</strong> triggers automatic customer conversion.
        </p>
      </div>

      <form onSubmit={handleAdd} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 max-w-xl">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New status label..."
          className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
        />
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="w-11 h-10 rounded-xl border border-slate-300 cursor-pointer p-1"
        />
        <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold">
          Add Status
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {statuses.map((st, idx) => (
          <div key={st.id} className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex flex-col">
                <button onClick={() => moveOrder(idx, -1)} className="text-slate-400 hover:text-slate-700 text-xs">▲</button>
                <button onClick={() => moveOrder(idx, 1)} className="text-slate-400 hover:text-slate-700 text-xs">▼</button>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold text-white" style={{ backgroundColor: st.color }}>
                {st.name}
              </span>
              {st.is_conversion_status && (
                <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md font-medium">
                  Triggers Customer Conversion
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <input
                type="color"
                value={st.color}
                onChange={async (e) => {
                  await supabase.from('lead_statuses').update({ color: e.target.value }).eq('id', st.id);
                  onRefresh();
                }}
                className="w-8 h-8 rounded cursor-pointer border-0"
              />
              {!st.is_conversion_status && (
                <button
                  onClick={async () => {
                    await supabase.from('lead_statuses').update({ is_active: !st.is_active }).eq('id', st.id);
                    onRefresh();
                  }}
                  className="text-xs px-3 py-1.5 rounded-lg border border-slate-200"
                >
                  {st.is_active ? 'Deactivate' : 'Activate'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CalendarView({
  leads, today, calView, setCalView, calDate, setCalDate,
  selectedCalDay, setSelectedCalDay,
  getCategoryName, getCourseName, getStatusObj, onView, onReschedule
}) {
  const year = calDate.getFullYear();
  const month = calDate.getMonth();

  const daysInMonth = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const str = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr: str });
    }
    return cells;
  }, [year, month]);

  const weekDays = useMemo(() => {
    const base = new Date(selectedCalDay + 'T00:00:00');
    const start = new Date(base);
    start.setDate(base.getDate() - base.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
  }, [selectedCalDay]);

  const dayContacts = leads.filter((l) => l.next_followup_date === selectedCalDay);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Follow-up Calendar</h1>
          <p className="text-sm text-slate-500">Track overdue, today's, and upcoming lead follow-ups</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-slate-200/70 p-1 rounded-xl">
            {['month', 'week', 'day'].map((v) => (
              <button
                key={v}
                onClick={() => setCalView(v)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize ${
                  calView === v ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <button
            onClick={() => setCalDate(new Date(year, month - 1, 1))}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold px-2">
            {calDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </span>
          <button
            onClick={() => setCalDate(new Date(year, month + 1, 1))}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4">
          {calView === 'month' && (
            <>
              <div className="grid grid-cols-7 text-center text-xs font-semibold text-slate-400 pb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {daysInMonth.map((cell, idx) => {
                  if (!cell) return <div key={idx} className="h-20 rounded-xl bg-slate-50/50" />;
                  const items = leads.filter((l) => l.next_followup_date === cell.dateStr);
                  const isSelected = cell.dateStr === selectedCalDay;
                  const isOverdue = cell.dateStr < today && items.length > 0;
                  const isToday = cell.dateStr === today;
                  return (
                    <button
                      key={cell.dateStr}
                      onClick={() => setSelectedCalDay(cell.dateStr)}
                      className={`h-20 p-2 rounded-xl border text-left flex flex-col justify-between transition ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20'
                          : 'border-slate-100 hover:border-slate-300'
                      }`}
                    >
                      <span className={`text-xs font-bold ${isToday ? 'bg-blue-600 text-white px-1.5 py-0.5 rounded-md' : 'text-slate-700'}`}>
                        {cell.day}
                      </span>
                      {items.length > 0 && (
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full truncate ${
                            isOverdue
                              ? 'bg-red-100 text-red-700'
                              : isToday
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {items.length} follow-up{items.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {calView === 'week' && (
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {weekDays.map((dStr) => {
                const items = leads.filter((l) => l.next_followup_date === dStr);
                return (
                  <button
                    key={dStr}
                    onClick={() => setSelectedCalDay(dStr)}
                    className={`p-3 rounded-xl border text-left min-h-[140px] ${
                      selectedCalDay === dStr ? 'border-blue-600 bg-blue-50/40' : 'border-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-700 mb-2">{formatDateDisplay(dStr)}</div>
                    <div className="space-y-1">
                      {items.map((it) => (
                        <div key={it.id} className="text-[11px] p-1.5 rounded bg-amber-50 text-amber-900 truncate font-medium">
                          {it.name}
                        </div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {calView === 'day' && (
            <div className="p-4">
              <h3 className="font-bold text-slate-900 mb-3">Schedule for {formatDateDisplay(selectedCalDay)}</h3>
              {dayContacts.length === 0 ? (
                <p className="text-sm text-slate-500">No leads scheduled on this date.</p>
              ) : (
                <div className="space-y-2">
                  {dayContacts.map((c) => (
                    <div key={c.id} className="p-3 border border-slate-200 rounded-xl flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-sm">{c.name}</div>
                        <div className="text-xs text-slate-500">{getCategoryName(c.category_id)} • {getCourseName(c.course_id)}</div>
                      </div>
                      <button onClick={() => onView(c)} className="text-xs font-semibold text-blue-600 hover:underline">
                        Open Profile
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Selected Date Agenda Drawer */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="font-bold text-slate-900 mb-1">{formatDateDisplay(selectedCalDay)}</h3>
          <p className="text-xs text-slate-500 mb-4">{dayContacts.length} scheduled lead follow-up(s)</p>
          <div className="space-y-3">
            {dayContacts.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">Click any highlighted date to view scheduled leads.</p>
            ) : (
              dayContacts.map((c) => {
                const st = getStatusObj(c.lead_status_id);
                return (
                  <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-start justify-between">
                      <button onClick={() => onView(c)} className="font-semibold text-sm text-slate-900 hover:text-blue-600 text-left">
                        {c.name}
                      </button>
                      <span className="text-[10px] px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: st.color }}>
                        {st.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">{getCourseName(c.course_id)}</div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <a href={`tel:${cleanPhone(c.primary_contact)}`} className="text-blue-600 font-medium">
                        {c.primary_contact || 'No phone'}
                      </a>
                      <button onClick={() => onReschedule(c)} className="text-amber-700 font-semibold hover:underline">
                        Reschedule
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CsvImportModal({ categories, courses, statuses, existingContacts, userId, onClose, onImported }) {
  const [rawRows, setRawRows] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [mapping, setMapping] = useState({
    name: '',
    primary_contact: '',
    whatsapp_number: '',
    email: '',
    category: '',
    course: '',
    next_followup_date: '',
    latest_remark: '',
  });
  const [importing, setImporting] = useState(false);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result || '';
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) return;
      const parseLine = (line) => line.split(',').map((cell) => cell.replace(/^"|"$/g, '').trim());
      const cols = parseLine(lines[0]);
      const data = lines.slice(1).map((l) => {
        const vals = parseLine(l);
        const obj = {};
        cols.forEach((col, i) => { obj[col] = vals[i] || ''; });
        return obj;
      });
      setHeaders(cols);
      setRawRows(data);

      // Auto-guess column mapping
      const guess = (keywords) => cols.find((c) => keywords.some((k) => c.toLowerCase().includes(k))) || '';
      setMapping({
        name: guess(['name', 'student']),
        primary_contact: guess(['phone', 'primary', 'mobile', 'contact']),
        whatsapp_number: guess(['whatsapp', 'wa']),
        email: guess(['email', 'mail']),
        category: guess(['category', 'branch', 'stream']),
        course: guess(['course', 'program']),
        next_followup_date: guess(['follow', 'date']),
        latest_remark: guess(['remark', 'note']),
      });
    };
    reader.readAsText(file);
  };

  const previewRows = useMemo(() => {
    if (!mapping.name) return [];
    const existingPhones = new Set(existingContacts.map((c) => cleanPhone(c.primary_contact)).filter(Boolean));
    return rawRows.map((row, idx) => {
      const name = row[mapping.name] || '';
      const phone = row[mapping.primary_contact] || '';
      const isDuplicate = phone && existingPhones.has(cleanPhone(phone));
      const valid = Boolean(name.trim());
      return { idx, row, name, phone, isDuplicate, valid };
    });
  }, [rawRows, mapping, existingContacts]);

  const handleConfirmImport = async () => {
    const validItems = previewRows.filter((p) => p.valid);
    if (validItems.length === 0) return;
    setImporting(true);
    const defaultStatus = statuses[0]?.id || null;

    const payload = validItems.map(({ row }) => {
      const catText = (row[mapping.category] || '').toLowerCase();
      const courseText = (row[mapping.course] || '').toLowerCase();
      const matchedCat = categories.find((c) => c.name.toLowerCase() === catText) || categories[0];
      const matchedCourse = courses.find((c) => c.name.toLowerCase() === courseText);

      return {
        user_id: userId,
        name: row[mapping.name],
        primary_contact: row[mapping.primary_contact] || '',
        whatsapp_number: row[mapping.whatsapp_number] || row[mapping.primary_contact] || '',
        email: row[mapping.email] || '',
        category_id: matchedCat?.id || null,
        course_id: matchedCourse?.id || null,
        lead_status_id: defaultStatus,
        contact_type: 'lead',
        next_followup_date: row[mapping.next_followup_date] || getTodayStr(),
        latest_remark: row[mapping.latest_remark] || 'Imported via CSV',
      };
    });

    await supabase.from('contacts').insert(payload);
    setImporting(false);
    onImported(payload.length);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl my-8">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-bold text-slate-900">Import Contacts (CSV)</h3>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          type="file"
          accept=".csv"
          onChange={handleFile}
          className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 mb-4"
        />

        {headers.length > 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl">
              {Object.keys(mapping).map((field) => (
                <div key={field}>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    {field.replace(/_/g, ' ')} {field === 'name' && '*'}
                  </label>
                  <select
                    value={mapping[field]}
                    onChange={(e) => setMapping({ ...mapping, [field]: e.target.value })}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="">-- Skip --</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Name</th>
                    <th className="p-2.5">Phone</th>
                    <th className="p-2.5">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.slice(0, 20).map((p) => (
                    <tr key={p.idx}>
                      <td className="p-2.5 font-medium">{p.name || '—'}</td>
                      <td className="p-2.5">{p.phone || '—'}</td>
                      <td className="p-2.5">
                        {!p.valid ? (
                          <span className="text-red-600 font-semibold">Missing Name (Skipped)</span>
                        ) : p.isDuplicate ? (
                          <span className="text-amber-600 font-semibold">Duplicate Phone Warning</span>
                        ) : (
                          <span className="text-emerald-600 font-semibold">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-sm">Cancel</button>
              <button
                disabled={importing || previewRows.filter((p) => p.valid).length === 0}
                onClick={handleConfirmImport}
                className="px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:opacity-50"
              >
                {importing ? 'Importing...' : `Confirm Import (${previewRows.filter((p) => p.valid).length} rows)`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SettingsView({ session, contacts, leads, customers, auditLogs, onExportAll, onOpenImport }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings & Cloud Backup</h1>
        <p className="text-sm text-slate-500">Account security, database backup exports, and system audit logs</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-slate-900 font-bold">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span>Authenticated Session & Security</span>
          </div>
          <div className="text-sm text-slate-600 space-y-2">
            <div><strong>Owner Email:</strong> {session.user.email}</div>
            <div><strong>User UUID:</strong> <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{session.user.id}</code></div>
            <div><strong>Row Level Security (RLS):</strong> <span className="text-emerald-600 font-semibold">Active & Enforced</span></div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-slate-900 font-bold">
            <Database className="w-5 h-5 text-blue-600" />
            <span>Data Backup & Migration</span>
          </div>
          <p className="text-xs text-slate-500">
            Currently storing {contacts.length} total records ({leads.length} leads, {customers.length} customers) in Supabase PostgreSQL.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={onExportAll}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
            >
              <Download className="w-4 h-4" /> Download Full CSV Backup
            </button>
            <button
              onClick={onOpenImport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium hover:bg-slate-50"
            >
              <Upload className="w-4 h-4" /> Import CSV
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex items-center gap-2 font-bold text-slate-900 mb-4">
          <History className="w-5 h-5 text-slate-600" />
          <span>Recent Audit Logs</span>
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">No audit events recorded yet.</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="text-xs p-2.5 rounded-xl bg-slate-50 flex items-center justify-between">
                <span className="font-mono font-semibold text-slate-700">{log.action}</span>
                <span className="text-slate-400">{new Date(log.created_at).toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
