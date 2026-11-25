'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { Card, StatCard } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, StatusBadge, PriorityBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { formatDate, getInitials, cn } from '@/lib/utils';
import {
  Crown,
  ShieldCheck,
  ShieldAlert,
  User,
  Users,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FolderKanban,
  Activity,
  ArrowRight,
  RefreshCw,
  Search,
  KeyRound,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Check,
  FileText,
  ExternalLink,
  UserCheck,
  UserX,
  Layers,
  ArrowRightLeft,
  Lock,
  Eye,
  EyeOff,
  CheckSquare,
  Building,
  Briefcase,
  Phone,
  Mail,
  UserPlus,
  Megaphone,
  Trash2,
  History,
  Clock,
} from 'lucide-react';

export default function MasterAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-28 bg-slate-900/60 rounded-2xl animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-slate-900/60 rounded-2xl animate-pulse" />
            ))}
          </div>
        </div>
      }
    >
      <MasterAdminContent />
    </Suspense>
  );
}

function MasterAdminContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTabParam = searchParams.get('tab');
  const tabParam = rawTabParam as 'admins' | 'users' | 'approvals' | 'watch' | 'broadcast' | 'transfer' | null;

  const { user, isSuperAdmin, loading: authLoading } = useAuth();
  const { socket } = useSocket();
  const { success, error: toastError, info } = useToast();

  const [activeTab, setActiveTab] = useState<'admins' | 'users' | 'approvals' | 'watch' | 'broadcast' | 'transfer'>(
    tabParam && ['admins', 'users', 'approvals', 'watch', 'broadcast', 'transfer'].includes(tabParam)
      ? tabParam
      : 'admins'
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Sync tab with URL query parameter (defaulting to 'admins' when tabParam is null or empty)
  useEffect(() => {
    if (rawTabParam === 'notifications') {
      router.replace('/notifications');
      return;
    }

    const validTabs: Array<'admins' | 'users' | 'approvals' | 'watch' | 'broadcast' | 'transfer'> = [
      'admins',
      'users',
      'approvals',
      'watch',
      'broadcast',
      'transfer',
    ];
    const targetTab = tabParam && validTabs.includes(tabParam) ? tabParam : 'admins';
    setActiveTab(targetTab);
  }, [tabParam]);

  // Data states
  const [overview, setOverview] = useState<any>(null);
  const [admins, setAdmins] = useState<any[]>([]);
  const [unassignedUsers, setUnassignedUsers] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);

  // Watch deck (read-only projects & tasks)
  const [watchProjects, setWatchProjects] = useState<any[]>([]);
  const [watchTasks, setWatchTasks] = useState<any[]>([]);
  const [watchSubTab, setWatchSubTab] = useState<'projects' | 'tasks'>('projects');
  const [watchSearch, setWatchSearch] = useState('');

  // Expanded admin accordions
  const [expandedAdmins, setExpandedAdmins] = useState<Record<string, boolean>>({});

  // Expanded registration request history admin rows
  const [expandedHistoryAdmins, setExpandedHistoryAdmins] = useState<Record<string, boolean>>({});
  const toggleHistoryAdmin = (adminId: string) => {
    setExpandedHistoryAdmins((prev) => ({
      ...prev,
      [adminId]: !prev[adminId],
    }));
  };

  // User reassignment modal state
  const [reassignModalUser, setReassignModalUser] = useState<any>(null);
  const [selectedNewAdminId, setSelectedNewAdminId] = useState<string>('');
  const [isReassigning, setIsReassigning] = useState(false);

  // Approve Request Modal state (role + admin assignment)
  const [approveModalRequest, setApproveModalRequest] = useState<any>(null);
  const [approveRole, setApproveRole] = useState<'USER' | 'ADMIN'>('USER');
  const [approveAdminId, setApproveAdminId] = useState<string>('');
  const [isApproving, setIsApproving] = useState(false);

  // Create / Manage Master Admin state
  const [newMasterFullName, setNewMasterFullName] = useState('');
  const [newMasterEmail, setNewMasterEmail] = useState('');
  const [newMasterPassword, setNewMasterPassword] = useState('');
  const [newMasterConfirmPassword, setNewMasterConfirmPassword] = useState('');
  const [showNewMasterPassword, setShowNewMasterPassword] = useState(false);
  const [showNewMasterConfirmPassword, setShowNewMasterConfirmPassword] = useState(false);
  const [newMasterPhone, setNewMasterPhone] = useState('');
  const [newMasterDepartment, setNewMasterDepartment] = useState('Executive Leadership');
  const [newMasterJobTitle, setNewMasterJobTitle] = useState('Co-Master Administrator');
  const [masterSecurityPassword, setMasterSecurityPassword] = useState('');
  const [showMasterSecurityPassword, setShowMasterSecurityPassword] = useState(false);
  const [isCreatingMaster, setIsCreatingMaster] = useState(false);
  const [isMasterFormReady, setIsMasterFormReady] = useState(false);

  // Promote existing admin state
  const [promoteAdminId, setPromoteAdminId] = useState('');
  const [promoteMasterPassword, setPromoteMasterPassword] = useState('');
  const [showPromoteMasterPassword, setShowPromoteMasterPassword] = useState(false);
  const [isPromotingMaster, setIsPromotingMaster] = useState(false);

  // Current Master Admins list
  const [masterAdminsList, setMasterAdminsList] = useState<any[]>([]);
  const [masterMode, setMasterMode] = useState<'create' | 'promote'>('create');

  useEffect(() => {
    if (activeTab === 'transfer') {
      setNewMasterEmail('');
      setNewMasterPassword('');
      setNewMasterConfirmPassword('');
      setMasterSecurityPassword('');
      const timer = setTimeout(() => {
        setIsMasterFormReady(true);
        setNewMasterEmail('');
        setNewMasterPassword('');
        setNewMasterConfirmPassword('');
        setMasterSecurityPassword('');
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [activeTab, masterMode]);

  // Action loader id
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Search filter
  const [adminSearch, setAdminSearch] = useState('');

  // Delete Admin state
  const [deleteAdminModal, setDeleteAdminModal] = useState<any | null>(null);
  const [isDeletingAdmin, setIsDeletingAdmin] = useState(false);

  // All Users Platform Directory state
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [allUsersLoading, setAllUsersLoading] = useState(false);
  const [allUsersPage, setAllUsersPage] = useState(1);
  const [allUsersSearch, setAllUsersSearch] = useState('');
  const [allUsersRole, setAllUsersRole] = useState('ADMIN');
  const [allUsersStatus, setAllUsersStatus] = useState('');
  const [allUsersPagination, setAllUsersPagination] = useState({ page: 1, limit: 20, total: 0, pages: 1 });
  const [deleteUserModal, setDeleteUserModal] = useState<any | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  // Dedicated Admin Workspace Inspection state
  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(searchParams.get('adminId') || null);
  const [adminWorkspaceData, setAdminWorkspaceData] = useState<any | null>(null);
  const [adminWorkspaceLoading, setAdminWorkspaceLoading] = useState(false);
  const [adminWorkspaceTab, setAdminWorkspaceTab] = useState<'users' | 'tasks' | 'projects'>('users');
  const [adminWorkspaceUserSearch, setAdminWorkspaceUserSearch] = useState('');
  const [adminWorkspaceTaskSearch, setAdminWorkspaceTaskSearch] = useState('');
  const [adminWorkspaceTaskStatus, setAdminWorkspaceTaskStatus] = useState('ALL');

  // Platform Broadcast Announcements state
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastContent, setBroadcastContent] = useState('');
  const [broadcastPriority, setBroadcastPriority] = useState<'NORMAL' | 'URGENT'>('NORMAL');
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastHistory, setBroadcastHistory] = useState<any[]>([]);
  const [broadcastHistoryLoading, setBroadcastHistoryLoading] = useState(false);
  const [broadcastToDelete, setBroadcastToDelete] = useState<any | null>(null);
  const [deletingBroadcast, setDeletingBroadcast] = useState(false);

  // User Registration Request History state
  const [requestHistory, setRequestHistory] = useState<any[]>([]);
  const [requestHistoryLoading, setRequestHistoryLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyDecisionFilter, setHistoryDecisionFilter] = useState<'ALL' | 'APPROVED' | 'REJECTED' | 'PENDING'>('ALL');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPagination, setHistoryPagination] = useState({ page: 1, limit: 15, total: 0, pages: 1 });
  const [historySummary, setHistorySummary] = useState({ total: 0, approved: 0, rejected: 0, pending: 0 });

  // 1. Initial Data Fetch
  const loadMasterData = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);

    try {
      const [overviewRes, adminsRes, requestsRes, watchRes, historyRes, masterAdminsRes] = await Promise.all([
        api.masterAdmin.getOverview(),
        api.masterAdmin.getAdmins(),
        api.masterAdmin.getPendingRequests(),
        api.masterAdmin.getWatchDeck(),
        api.masterAdmin.getRequestHistory({ page: 1, limit: 15 }),
        api.masterAdmin.getMasterAdmins(),
      ]);

      setOverview(overviewRes);
      setAdmins(adminsRes.admins || []);
      setUnassignedUsers(adminsRes.unassignedUsers || []);
      setPendingRequests(requestsRes.requests || []);
      setWatchProjects(watchRes.projects || []);
      setWatchTasks(watchRes.tasks || []);
      setMasterAdminsList(masterAdminsRes.masterAdmins || []);
      if (historyRes) {
        setRequestHistory(historyRes.history || []);
        setHistoryPagination(historyRes.pagination || { page: 1, limit: 15, total: 0, pages: 1 });
        setHistorySummary(historyRes.summary || { total: 0, approved: 0, rejected: 0, pending: 0 });
      }

      if (adminsRes.admins && adminsRes.admins.length > 0) {
        setExpandedAdmins((prev) => ({
          ...prev,
          [adminsRes.admins[0].id]: true,
        }));
      }
    } catch (err: any) {
      console.error('Failed to load master admin data:', err);
      toastError(err.message || 'Failed to fetch master admin workspace data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Re-fetch live data whenever the active tab changes or on initial auth load
  useEffect(() => {
    if (!authLoading && !isSuperAdmin) {
      return;
    }
    if (isSuperAdmin) {
      loadMasterData(loading ? false : true);
    }
  }, [isSuperAdmin, authLoading, activeTab]);

  // Dedicated Admin Workspace Inspection loaders
  const loadAdminWorkspace = async (adminId: string, silent = false) => {
    if (!silent) setAdminWorkspaceLoading(true);
    try {
      const res = await api.masterAdmin.getAdminWorkspace(adminId);
      setAdminWorkspaceData(res);
      setSelectedAdminId(adminId);
    } catch (err: any) {
      toastError(err.message || 'Failed to load administrator workspace data.');
    } finally {
      if (!silent) setAdminWorkspaceLoading(false);
    }
  };

  const handleOpenAdminWorkspace = (adminId: string) => {
    setSelectedAdminId(adminId);
    loadAdminWorkspace(adminId);
    const params = new URLSearchParams(searchParams.toString());
    params.set('adminId', adminId);
    router.push(`/master-admin?${params.toString()}`);
  };

  const handleBackFromAdminWorkspace = () => {
    setSelectedAdminId(null);
    setAdminWorkspaceData(null);
    const params = new URLSearchParams(searchParams.toString());
    params.delete('adminId');
    router.push(`/master-admin?${params.toString()}`);
  };

  const adminIdParam = searchParams.get('adminId');
  useEffect(() => {
    if (adminIdParam && isSuperAdmin) {
      if (adminIdParam !== selectedAdminId) {
        setSelectedAdminId(adminIdParam);
        loadAdminWorkspace(adminIdParam);
      }
    } else if (!adminIdParam && selectedAdminId) {
      setSelectedAdminId(null);
      setAdminWorkspaceData(null);
    }
  }, [adminIdParam, isSuperAdmin]);

  // 2. Real-time Socket.IO Listeners
  useEffect(() => {
    if (!socket) return;

    const handleNewAdminRequest = (data: any) => {
      info(`New sign-up request from ${data.fullName || data.applicantName || 'a new user'}.`);
      loadMasterData(true);
    };

    const handleOwnershipTransferred = () => {
      info('Master Administrator ownership has been transferred.');
      loadMasterData(true);
    };

    const handleSilentRefresh = () => {
      loadMasterData(true);
      if (selectedAdminId) {
        loadAdminWorkspace(selectedAdminId, true);
      }
    };

    const handleNewAnnouncement = () => {
      loadBroadcastHistory(true);
      loadMasterData(true);
    };

    const handleAnnouncementDeleted = (data: { id: string }) => {
      if (data?.id) {
        setBroadcastHistory((prev) => prev.filter((b) => b.id !== data.id));
      }
      loadMasterData(true);
    };

    socket.on('admin_approval_requested', handleNewAdminRequest);
    socket.on('master_admin_transferred', handleOwnershipTransferred);
    socket.on('signup_request:resolved', handleSilentRefresh);
    socket.on('admin:updated', handleSilentRefresh);
    socket.on('user:deleted', handleSilentRefresh);
    socket.on('task:created', handleSilentRefresh);
    socket.on('task:updated', handleSilentRefresh);
    socket.on('task:deleted', handleSilentRefresh);
    socket.on('project:created', handleSilentRefresh);
    socket.on('project:updated', handleSilentRefresh);
    socket.on('project:deleted', handleSilentRefresh);
    socket.on('team:member_joined', handleSilentRefresh);
    socket.on('new_announcement', handleNewAnnouncement);
    socket.on('announcement_deleted', handleAnnouncementDeleted);

    return () => {
      socket.off('admin_approval_requested', handleNewAdminRequest);
      socket.off('master_admin_transferred', handleOwnershipTransferred);
      socket.off('signup_request:resolved', handleSilentRefresh);
      socket.off('admin:updated', handleSilentRefresh);
      socket.off('user:deleted', handleSilentRefresh);
      socket.off('task:created', handleSilentRefresh);
      socket.off('task:updated', handleSilentRefresh);
      socket.off('task:deleted', handleSilentRefresh);
      socket.off('project:created', handleSilentRefresh);
      socket.off('project:updated', handleSilentRefresh);
      socket.off('project:deleted', handleSilentRefresh);
      socket.off('team:member_joined', handleSilentRefresh);
      socket.off('new_announcement', handleNewAnnouncement);
      socket.off('announcement_deleted', handleAnnouncementDeleted);
    };
  }, [socket, selectedAdminId]);

  // 3. Open Approval Modal for a Candidate
  const openApproveModal = (request: any) => {
    setApproveModalRequest(request);
    setApproveRole(request.role === 'ADMIN' ? 'ADMIN' : 'USER');
    // Default to first active admin if available
    const activeAdmin = admins.find((a) => !a.isSuperAdmin && a.status === 'ACTIVE');
    setApproveAdminId(activeAdmin ? activeAdmin.id : '');
  };

  // 4. Confirm Approve Candidate
  const handleConfirmApproval = async () => {
    if (!approveModalRequest) return;
    setIsApproving(true);
    setProcessingId(approveModalRequest.id);

    try {
      const res = await api.masterAdmin.approveRequest(approveModalRequest.id, {
        role: approveRole,
        adminId: approveRole === 'USER' && approveAdminId ? approveAdminId : undefined,
      });

      success(res.message || `Account approved for ${approveModalRequest.fullName}`);
      setApproveModalRequest(null);
      await loadMasterData(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to authorize account.');
    } finally {
      setIsApproving(false);
      setProcessingId(null);
    }
  };

  // 5. Reject Candidate Request
  const handleRejectCandidate = async (candidateId: string, candidateName: string) => {
    if (!confirm(`Are you sure you want to reject the registration request from ${candidateName}?`)) return;
    setProcessingId(candidateId);
    try {
      const res = await api.masterAdmin.rejectRequest(candidateId);
      info(res.message || `${candidateName}'s request was rejected.`);
      await loadMasterData(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to reject applicant.');
    } finally {
      setProcessingId(null);
    }
  };

  // 5b. Load User Registration Request History
  const loadRequestHistory = async (page = 1) => {
    try {
      setRequestHistoryLoading(true);
      const res = await api.masterAdmin.getRequestHistory({
        page,
        limit: 15,
        search: historySearch || undefined,
        decision: historyDecisionFilter !== 'ALL' ? historyDecisionFilter : undefined,
      });
      setRequestHistory(res.history || []);
      setHistoryPagination(res.pagination || { page: 1, limit: 15, total: 0, pages: 1 });
      setHistorySummary(res.summary || { total: 0, approved: 0, rejected: 0, pending: 0 });
      setHistoryPage(page);
    } catch (err: any) {
      console.error('Failed to load request history:', err);
    } finally {
      setRequestHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'approvals' && isSuperAdmin) {
      loadRequestHistory(1);
    }
  }, [activeTab, historyDecisionFilter]);

  // 6. Suspend / Activate Sub-Admin
  const handleToggleAdminStatus = async (adminId: string, currentStatus: string, adminName: string) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const actionLabel = newStatus === 'ACTIVE' ? 'activate' : 'suspend';

    if (!confirm(`Are you sure you want to ${actionLabel} Administrator ${adminName}?`)) return;

    setProcessingId(adminId);
    try {
      const res = await api.masterAdmin.updateAdminStatus(adminId, newStatus);
      success(res.message || `Administrator ${newStatus === 'ACTIVE' ? 'Activated' : 'Suspended'}`);
      await loadMasterData(true);
      if (selectedAdminId === adminId) {
        await loadAdminWorkspace(selectedAdminId, true);
      }
    } catch (err: any) {
      toastError(err.message || 'Failed to update administrator status.');
    } finally {
      setProcessingId(null);
    }
  };

  // 7. User Reassignment
  const handleConfirmReassign = async () => {
    if (!reassignModalUser) return;
    setIsReassigning(true);
    try {
      const targetAdminId = selectedNewAdminId === '__unassigned' ? null : selectedNewAdminId;
      await api.masterAdmin.assignUser(reassignModalUser.id, targetAdminId);
      success(`${reassignModalUser.fullName} has been re-assigned.`);
      setReassignModalUser(null);
      await loadMasterData(true);
      if (selectedAdminId) {
        await loadAdminWorkspace(selectedAdminId, true);
      }
    } catch (err: any) {
      toastError(err.message || 'Failed to reassign user to admin.');
    } finally {
      setIsReassigning(false);
    }
  };

  // 8. Create & Manage Master Administrators
  const loadMasterAdminsList = async () => {
    try {
      const res = await api.masterAdmin.getMasterAdmins();
      setMasterAdminsList(res.masterAdmins || []);
    } catch (err) {
      console.error('Failed to load master admins list:', err);
    }
  };

  const handleCreateNewMasterAdmin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newMasterFullName.trim() || !newMasterEmail.trim() || !newMasterPassword || !masterSecurityPassword) {
      toastError('Please fill in all required fields including your current Master Admin password.');
      return;
    }

    if (newMasterPassword.length < 8) {
      toastError('New account password must be at least 8 characters long.');
      return;
    }

    if (newMasterPassword !== newMasterConfirmPassword) {
      toastError('New account passwords do not match.');
      return;
    }

    const cleanPhone = newMasterPhone ? newMasterPhone.trim().replace(/\D/g, '') : '';
    if (cleanPhone && cleanPhone.length !== 10) {
      toastError('Phone number must be exactly 10 digits.');
      return;
    }

    setIsCreatingMaster(true);
    try {
      const res = await api.masterAdmin.createMasterAdmin({
        fullName: newMasterFullName.trim(),
        email: newMasterEmail.trim(),
        password: newMasterPassword,
        masterPassword: masterSecurityPassword,
        phone: cleanPhone || undefined,
        department: newMasterDepartment.trim() || undefined,
        jobTitle: newMasterJobTitle.trim() || undefined,
      });

      success(res.message || 'New Master Administrator created successfully!');
      setNewMasterFullName('');
      setNewMasterEmail('');
      setNewMasterPassword('');
      setNewMasterConfirmPassword('');
      setNewMasterPhone('');
      setMasterSecurityPassword('');
      await loadMasterAdminsList();
      await loadMasterData(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to create Master Administrator.');
    } finally {
      setIsCreatingMaster(false);
    }
  };

  const handlePromoteToMasterAdmin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!promoteAdminId || !promoteMasterPassword) {
      toastError('Please select a Company Administrator and enter your Master Admin password.');
      return;
    }

    setIsPromotingMaster(true);
    try {
      const res = await api.masterAdmin.promoteToMasterAdmin({
        targetAdminId: promoteAdminId,
        masterPassword: promoteMasterPassword,
      });

      success(res.message || 'Administrator successfully elevated to Master Administrator!');
      setPromoteAdminId('');
      setPromoteMasterPassword('');
      await loadMasterAdminsList();
      await loadMasterData(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to promote Administrator to Master Admin.');
    } finally {
      setIsPromotingMaster(false);
    }
  };

  // 9. All Users Directory Functions
  const loadAllUsers = async (page = 1) => {
    setAllUsersLoading(true);
    try {
      const res = await api.masterAdmin.getAllUsers({
        page,
        limit: 20,
        search: allUsersSearch || undefined,
        role: allUsersRole || undefined,
        status: allUsersStatus || undefined,
      });
      setAllUsers(res.users);
      setAllUsersPagination(res.pagination);
      setAllUsersPage(page);
    } catch (err: any) {
      toastError(err.message || 'Failed to load platform users.');
    } finally {
      setAllUsersLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'users' && isSuperAdmin) {
      loadAllUsers(1);
    }
  }, [activeTab, allUsersRole, allUsersStatus]);

  const handleToggleUserStatus = async (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      setProcessingId(userId);
      await api.masterAdmin.updateUserStatus(userId, nextStatus as any);
      setAllUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u))
      );
      success(`User account status changed to ${nextStatus}.`);
      if (selectedAdminId) {
        await loadAdminWorkspace(selectedAdminId, true);
      }
    } catch (err: any) {
      toastError(err.message || 'Failed to update user status.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteUserModal) return;
    try {
      setIsDeletingUser(true);
      await api.masterAdmin.deleteUser(deleteUserModal.id);
      success(`User ${deleteUserModal.fullName} deleted from platform.`);
      setDeleteUserModal(null);
      await loadAllUsers(allUsersPage);
      await loadMasterData(true);
      if (selectedAdminId) {
        await loadAdminWorkspace(selectedAdminId, true);
      }
      await loadRequestHistory(historyPage);
    } catch (err: any) {
      toastError(err.message || 'Failed to delete user.');
    } finally {
      setIsDeletingUser(false);
    }
  };

  const handleConfirmDeleteAdmin = async () => {
    if (!deleteAdminModal) return;
    try {
      setIsDeletingAdmin(true);
      const targetId = deleteAdminModal.id;
      await api.masterAdmin.deleteUser(targetId);
      success(`Company Administrator ${deleteAdminModal.fullName} deleted successfully.`);
      setDeleteAdminModal(null);
      await loadMasterData(true);
      if (selectedAdminId === targetId) {
        handleBackFromAdminWorkspace();
      }
      await loadAllUsers(allUsersPage);
      await loadRequestHistory(historyPage);
    } catch (err: any) {
      toastError(err.message || 'Failed to delete company administrator.');
    } finally {
      setIsDeletingAdmin(false);
    }
  };

  // 10. Broadcast Platform Announcement
  const loadBroadcastHistory = async (silent = false) => {
    if (!silent) setBroadcastHistoryLoading(true);
    try {
      const res = await api.masterAdmin.getBroadcastAnnouncements();
      setBroadcastHistory(res.announcements || []);
    } catch (err: any) {
      console.error('Failed to load broadcast history:', err);
    } finally {
      if (!silent) setBroadcastHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'broadcast' && isSuperAdmin) {
      loadBroadcastHistory();
    }
  }, [activeTab, isSuperAdmin]);

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastContent.trim()) {
      toastError('Title and message content are required.');
      return;
    }
    try {
      setIsBroadcasting(true);
      await api.masterAdmin.broadcastAnnouncement({
        title: broadcastTitle,
        content: broadcastContent,
        priority: broadcastPriority,
      });
      success('Platform broadcast transmitted to all administrators and employees.');
      setBroadcastTitle('');
      setBroadcastContent('');
      await loadBroadcastHistory(true);
      await loadMasterData(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to send broadcast announcement.');
    } finally {
      setIsBroadcasting(false);
    }
  };

  const handleDeleteBroadcast = async () => {
    if (!broadcastToDelete) return;
    try {
      setDeletingBroadcast(true);
      await api.masterAdmin.deleteBroadcastAnnouncement(broadcastToDelete.id);
      setBroadcastHistory((prev) => prev.filter((b) => b.id !== broadcastToDelete.id));
      success('Broadcast announcement deleted successfully.');
      setBroadcastToDelete(null);
    } catch (err: any) {
      toastError(err.message || 'Failed to delete broadcast announcement.');
    } finally {
      setDeletingBroadcast(false);
    }
  };

  const toggleAdminAccordion = (adminId: string) => {
    setExpandedAdmins((prev) => ({
      ...prev,
      [adminId]: !prev[adminId],
    }));
  };

  const filteredAdmins = admins.filter(
    (a) =>
      a.fullName?.toLowerCase().includes(adminSearch.toLowerCase()) ||
      a.email?.toLowerCase().includes(adminSearch.toLowerCase()) ||
      a.department?.toLowerCase().includes(adminSearch.toLowerCase())
  );

  const filteredWatchProjects = watchProjects.filter(
    (p) =>
      p.name?.toLowerCase().includes(watchSearch.toLowerCase()) ||
      p.createdByName?.toLowerCase().includes(watchSearch.toLowerCase()) ||
      p.status?.toLowerCase().includes(watchSearch.toLowerCase())
  );

  const filteredWatchTasks = watchTasks.filter(
    (t) =>
      t.title?.toLowerCase().includes(watchSearch.toLowerCase()) ||
      t.assigneeName?.toLowerCase().includes(watchSearch.toLowerCase()) ||
      t.projectName?.toLowerCase().includes(watchSearch.toLowerCase()) ||
      t.status?.toLowerCase().includes(watchSearch.toLowerCase())
  );

  const renderAdminWorkspace = () => {
    if (adminWorkspaceLoading || !adminWorkspaceData) {
      return (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBackFromAdminWorkspace}
              icon={<ChevronLeft className="w-4 h-4" />}
            >
              Back to Admins Directory
            </Button>
          </div>
          <div className="h-32 bg-slate-900/60 rounded-2xl animate-pulse" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-24 bg-slate-900/60 rounded-2xl animate-pulse" />
            ))}
          </div>
          <div className="h-96 bg-slate-900/60 rounded-2xl animate-pulse" />
        </div>
      );
    }

    const { admin, stats, users: workforceUsers, projects: compProjects, tasks: compTasks } = adminWorkspaceData;

    // Filter workforce users under this admin
    const filteredWorkforce = (workforceUsers || []).filter((u: any) => {
      if (!adminWorkspaceUserSearch) return true;
      const q = adminWorkspaceUserSearch.toLowerCase();
      return (
        u.fullName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.department?.toLowerCase().includes(q) ||
        u.jobTitle?.toLowerCase().includes(q)
      );
    });

    // Filter company tasks
    const filteredCompTasks = (compTasks || []).filter((t: any) => {
      if (adminWorkspaceTaskStatus !== 'ALL' && t.status !== adminWorkspaceTaskStatus) return false;
      if (!adminWorkspaceTaskSearch) return true;
      const q = adminWorkspaceTaskSearch.toLowerCase();
      return (
        t.title?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.projectName?.toLowerCase().includes(q) ||
        t.assigneeName?.toLowerCase().includes(q)
      );
    });

    return (
      <div className="space-y-6 animate-in fade-in-50 duration-200">
        {/* Top Header & Breadcrumb */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBackFromAdminWorkspace}
              icon={<ChevronLeft className="w-4 h-4" />}
            >
              Back to Admins Directory
            </Button>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Platform</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
              <span>Company Admins</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
              <span className="font-bold text-slate-200">{admin.fullName}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!admin.isSuperAdmin && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={processingId === admin.id}
                  onClick={() => handleToggleAdminStatus(admin.id, admin.status, admin.fullName)}
                  icon={
                    admin.status === 'ACTIVE' ? (
                      <UserX className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                    )
                  }
                >
                  {admin.status === 'ACTIVE' ? (
                    <span className="text-amber-400 font-semibold">Suspend Admin</span>
                  ) : (
                    <span className="text-emerald-400 font-semibold">Activate Admin</span>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={processingId === admin.id}
                  onClick={() => setDeleteAdminModal(admin)}
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                >
                  Delete Admin
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Administrator Profile Card */}
        <Card className="p-6 bg-slate-900/90 border-slate-800 relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start md:items-center gap-4">
              <div
                className="w-16 h-16 rounded-2xl bg-brand-600 avatar-badge flex items-center justify-center font-black text-xl shadow-lg border border-brand-500/30 shrink-0"
                style={{ color: '#FFFFFF' }}
              >
                {getInitials(admin.fullName || 'Admin')}
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-black text-slate-100">{admin.fullName}</h1>
                  {admin.userCode && !admin.isSuperAdmin && (
                    <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-300 border border-brand-500/30 select-all">
                      {admin.userCode}
                    </span>
                  )}
                  {admin.userCodePrefix && !admin.isSuperAdmin && (
                    <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700" title="Team Code Prefix">
                      Prefix: {admin.userCodePrefix}
                    </span>
                  )}
                  {admin.isSuperAdmin ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-400/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40">
                      <Crown className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      Master Administrator
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-brand-500/20 text-brand-300 border border-brand-500/30">
                      <ShieldCheck className="w-3.5 h-3.5 text-brand-400" />
                      Company Administrator
                    </span>
                  )}
                  <StatusBadge status={admin.status} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300 font-medium">
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    {admin.email}
                  </span>
                  {admin.phone && (
                    <span className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-500" />
                      {admin.phone}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-slate-500" />
                    {admin.department || 'Operations'}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                    {admin.jobTitle || 'Administrator'}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    Joined {formatDate(admin.createdAt)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* 6 Metric StatCards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Card className="p-4 bg-slate-900/90 border-slate-800">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Users</p>
              <Users className="w-4 h-4 text-brand-400" />
            </div>
            <p className="text-2xl font-black text-brand-300 mt-2">{stats.totalUsers}</p>
            <p className="text-[11px] text-emerald-400 mt-0.5 font-medium">{stats.activeUsers} Active Members</p>
          </Card>

          <Card className="p-4 bg-slate-900/90 border-slate-800">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Projects</p>
              <FolderKanban className="w-4 h-4 text-blue-400" />
            </div>
            <p className="text-2xl font-black text-blue-400 mt-2">{stats.totalProjects}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium">Workspaces</p>
          </Card>

          <Card className="p-4 bg-slate-900/90 border-slate-800">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Tasks</p>
              <CheckSquare className="w-4 h-4 text-purple-400" />
            </div>
            <p className="text-2xl font-black text-purple-400 mt-2">{stats.totalTasks}</p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium">All Company Tasks</p>
          </Card>

          <Card className="p-4 bg-slate-900/90 border-slate-800">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Completed</p>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-black text-emerald-400 mt-2">{stats.completedTasks}</p>
            <p className="text-[11px] text-emerald-400/80 mt-0.5 font-medium">
              {stats.totalTasks > 0 ? `${Math.round((stats.completedTasks / stats.totalTasks) * 100)}% Complete` : '0% Complete'}
            </p>
          </Card>

          <Card className="p-4 bg-slate-900/90 border-slate-800">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">In Progress</p>
              <Activity className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-black text-amber-400 mt-2">{stats.inProgressTasks}</p>
            <p className="text-[11px] text-amber-400/80 mt-0.5 font-medium">{stats.todoTasks} To-Do</p>
          </Card>

          <Card className="p-4 bg-slate-900/90 border-slate-800">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Overdue Tasks</p>
              <AlertTriangle className={`w-4 h-4 ${stats.overdueTasks > 0 ? 'text-rose-400' : 'text-slate-400'}`} />
            </div>
            <p className={`text-2xl font-black mt-2 ${stats.overdueTasks > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {stats.overdueTasks}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
              {stats.overdueTasks > 0 ? 'Requires Follow-up' : 'All on Track'}
            </p>
          </Card>
        </div>

        {/* Sub-tabs Navigation */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setAdminWorkspaceTab('users')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              adminWorkspaceTab === 'users'
                ? 'bg-brand-600 text-white shadow-md'
                : 'bg-slate-850 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Total Users ({stats.totalUsers})</span>
          </button>

          <button
            onClick={() => setAdminWorkspaceTab('tasks')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              adminWorkspaceTab === 'tasks'
                ? 'bg-brand-600 text-white shadow-md'
                : 'bg-slate-850 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Tasks & Deadlines ({stats.totalTasks})</span>
          </button>

          <button
            onClick={() => setAdminWorkspaceTab('projects')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              adminWorkspaceTab === 'projects'
                ? 'bg-brand-600 text-white shadow-md'
                : 'bg-slate-850 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <FolderKanban className="w-4 h-4" />
            <span>Company Projects ({stats.totalProjects})</span>
          </button>
        </div>

        {/* SUB-TAB 1: WORKFORCE USERS */}
        {adminWorkspaceTab === 'users' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Users className="w-4 h-4 text-brand-400" />
                  <span>Workspace Users Under {admin.fullName}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  All employees and team members reporting to this Company Administrator ({stats.totalUsers} total members).
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={adminWorkspaceUserSearch}
                  onChange={(e) => setAdminWorkspaceUserSearch(e.target.value)}
                  placeholder="Search workspace users..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            {filteredWorkforce.length === 0 ? (
              <Card className="text-center p-12 bg-slate-900/60 border-dashed border-slate-800">
                <Users className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-300">No Workspace Users Assigned</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  There are currently no employees assigned under this administrator. You can assign users from the Sign-up Approvals queue or using the user reassignment tool.
                </p>
              </Card>
            ) : (
              <Card className="p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left min-w-[750px]">
                    <thead className="bg-slate-850 text-slate-400 font-semibold border-b border-slate-800 uppercase tracking-wider text-[10px] whitespace-nowrap">
                      <tr>
                        <th className="py-3 px-4 whitespace-nowrap">User</th>
                        <th className="py-3 px-4 whitespace-nowrap">Department / Role</th>
                        <th className="py-3 px-4 whitespace-nowrap">Status</th>
                        <th className="py-3 px-4 whitespace-nowrap">Tasks Assigned</th>
                        <th className="py-3 px-4 whitespace-nowrap">Joined Date</th>
                        <th className="py-3 px-4 text-center whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {filteredWorkforce.map((u: any) => (
                        <tr key={u.id} className="hover:bg-slate-800/30 transition">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-slate-800 text-slate-200 border border-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
                                {getInitials(u.fullName || 'User')}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-100 truncate">{u.fullName}</p>
                                <p className="text-[11px] text-slate-400 font-mono truncate">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                            <p className="font-medium text-slate-200">{u.department || 'General'}</p>
                            <p className="text-[10px] text-slate-400">{u.jobTitle || 'Team Member'}</p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <StatusBadge status={u.status} />
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-300 border border-purple-500/30 whitespace-nowrap">
                              {u._count?.assignedTasks || 0} Tasks
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-400 text-[11px] whitespace-nowrap">
                            {formatDate(u.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={processingId === u.id}
                                onClick={() => handleToggleUserStatus(u.id, u.status)}
                                title={u.status === 'ACTIVE' ? 'Suspend Account' : 'Reactivate Account'}
                              >
                                {u.status === 'ACTIVE' ? (
                                  <span className="text-amber-400 font-semibold text-[11px]">Suspend</span>
                                ) : (
                                  <span className="text-emerald-400 font-semibold text-[11px]">Activate</span>
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setReassignModalUser(u);
                                  setSelectedNewAdminId(admin.id);
                                }}
                                title="Reassign to another administrator"
                              >
                                <span className="text-brand-300 font-semibold text-[11px]">Reassign</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setDeleteUserModal(u)}
                                title="Delete User"
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* SUB-TAB 2: WORKSPACE TASKS */}
        {adminWorkspaceTab === 'tasks' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-purple-400" />
                  <span>Tasks Under {admin.fullName}&apos;s Workspace</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Read-only monitoring of all tasks created by or assigned within this administrator&apos;s workspace.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adminWorkspaceTaskSearch}
                    onChange={(e) => setAdminWorkspaceTaskSearch(e.target.value)}
                    placeholder="Search tasks..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="w-36">
                  <Select
                    size="sm"
                    value={adminWorkspaceTaskStatus}
                    onChange={(e) => setAdminWorkspaceTaskStatus(e.target.value)}
                    options={[
                      { label: 'All Statuses', value: 'ALL' },
                      { label: 'To-Do', value: 'TODO' },
                      { label: 'In Progress', value: 'IN_PROGRESS' },
                      { label: 'In Review', value: 'IN_REVIEW' },
                      { label: 'Completed', value: 'COMPLETED' },
                    ]}
                  />
                </div>
              </div>
            </div>

            {filteredCompTasks.length === 0 ? (
              <Card className="text-center p-12 bg-slate-900/60 border-dashed border-slate-800">
                <CheckSquare className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-300">No Tasks Found</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  No tasks matching the selected filters were found for this administrator&apos;s workspace.
                </p>
              </Card>
            ) : (
              <Card className="p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left min-w-[1100px]">
                    <thead className="bg-slate-850 text-slate-400 font-semibold border-b border-slate-800 uppercase tracking-wider text-[10px] whitespace-nowrap">
                      <tr>
                        <th className="py-3 px-4 whitespace-nowrap">Task</th>
                        <th className="py-3 px-4 whitespace-nowrap">Project</th>
                        <th className="py-3 px-4 whitespace-nowrap">Assignee</th>
                        <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                        <th className="py-3 px-4 whitespace-nowrap">Status</th>
                        <th className="py-3 px-4 whitespace-nowrap">Progress</th>
                        <th className="py-3 px-4 whitespace-nowrap">Due Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {filteredCompTasks.map((t: any) => {
                        const isOverdue = t.status !== 'COMPLETED' && t.dueDate && new Date(t.dueDate) < new Date();
                        return (
                          <tr key={t.id} className="hover:bg-slate-800/30 transition">
                            <td className="py-3 px-4 whitespace-nowrap">
                              <p className="font-bold text-slate-100">{t.title}</p>
                              {t.description && (
                                <p className="text-[11px] text-slate-400 truncate max-w-xs">{t.description}</p>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-blue-500/10 text-blue-300 border border-blue-500/30 whitespace-nowrap shrink-0">
                                {t.projectName}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center text-[9px] font-bold shrink-0 aspect-square">
                                  {getInitials(t.assigneeName)}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-200 truncate">{t.assigneeName}</p>
                                  {t.assigneeEmail && (
                                    <p className="text-[10px] text-slate-500 font-mono truncate">{t.assigneeEmail}</p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <PriorityBadge priority={t.priority} />
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <StatusBadge status={t.status} />
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden shrink-0">
                                  <div
                                    className="h-full bg-brand-500 rounded-full"
                                    style={{ width: `${t.progress || 0}%` }}
                                  />
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono">{t.progress || 0}%</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {t.dueDate ? (
                                <span className={`text-[11px] font-mono flex items-center gap-1 whitespace-nowrap ${isOverdue ? 'text-rose-400 font-bold' : 'text-slate-400'}`}>
                                  {isOverdue && <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />}
                                  {formatDate(t.dueDate)}
                                </span>
                              ) : (
                                <span className="text-slate-500 text-[11px]">No due date</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* SUB-TAB 3: COMPANY PROJECTS */}
        {adminWorkspaceTab === 'projects' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-blue-400" />
                <span>Projects Managed by {admin.fullName}</span>
              </h3>
              <p className="text-xs text-slate-400">
                All workspace projects created or owned by this administrator ({stats.totalProjects} total).
              </p>
            </div>

            {compProjects.length === 0 ? (
              <Card className="text-center p-12 bg-slate-900/60 border-dashed border-slate-800">
                <FolderKanban className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-300">No Projects Created</h4>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  This administrator has not yet initiated any projects within their company workspace.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {compProjects.map((p: any) => (
                  <Card key={p.id} className="p-5 bg-slate-900/80 border-slate-800 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-100 line-clamp-1">{p.name}</h4>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2 min-h-[32px]">
                        {p.description || 'No description provided.'}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Tasks</span>
                        <span className="font-bold text-purple-300">{p.tasksCount}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Team Members</span>
                        <span className="font-bold text-brand-300">{p.membersCount}</span>
                      </div>
                      {p.targetEndDate && (
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Target End</span>
                          <span className="font-mono text-slate-300 text-[11px]">{formatDate(p.targetEndDate)}</span>
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  if (authLoading) {
    return (
      <div className="space-y-6">
        <div className="h-28 bg-slate-900/60 rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-slate-900/60 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <Card className="max-w-md mx-auto text-center p-8 space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-100">Master Admin Access Required</h2>
        <p className="text-sm text-slate-400">
          This command center is restricted to the designated Master Administrator.
        </p>
        <div className="pt-2">
          <Link href="/dashboard">
            <Button variant="primary">Return to Workspace Dashboard</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Starting Overview Header & StatCards: Only shown on the starting panel (Company Admins overview) */}
      {activeTab === 'admins' && !selectedAdminId && (
        <>
          {/* Greeting Banner */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-950 via-slate-900 to-slate-900 border border-slate-800 p-6 sm:p-8">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-300 text-xs font-semibold uppercase tracking-wider mb-2">
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                  <span>HROS Platform</span>
                  <span className="w-1 h-1 rounded-full bg-brand-400" />
                  <span className="text-amber-400">Master Administration</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  Master Admin Command Center
                </h2>
                <p className="text-sm text-[#EAF4FC] dark:text-[#BFDBFE] mt-1 max-w-2xl font-medium leading-relaxed">
                  High-level supervisory oversight. Monitor total administrators and workspace hierarchies, authorize new user sign-up requests, and observe all workspace projects and tasks in read-only mode.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => loadMasterData(true)}
                  disabled={refreshing}
                  icon={
                    <RefreshCw
                      className={`w-4 h-4 shrink-0 text-[#052659] dark:text-white stroke-[#052659] dark:stroke-white ${
                        refreshing ? 'animate-spin' : ''
                      }`}
                    />
                  }
                  className="bg-white hover:bg-slate-50 text-[#052659] border-slate-200 dark:bg-white/15 dark:hover:bg-white/25 dark:text-white dark:border-white/35 shadow-sm font-semibold"
                >
                  <span className="text-[#052659] dark:text-white font-semibold">
                    {refreshing ? 'Syncing...' : 'Sync Live'}
                  </span>
                </Button>
              </div>
            </div>
          </div>

          {/* 4 StatCards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div onClick={() => { setActiveTab('admins'); router.push('/master-admin?tab=admins'); }} className="cursor-pointer group">
              <Card hoverEffect className="flex flex-col justify-between h-full border-brand-500/30 group-hover:border-brand-400/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Total Administrators
                  </span>
                  <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-brand-400 group-hover:scale-110 transition-transform">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-3xl font-black text-white tracking-tight">
                    {overview?.totalAdmins || 0}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-2 font-medium">
                  Authorized workspace admins &rarr;
                </p>
              </Card>
            </div>

            <div onClick={() => { setActiveTab('users'); router.push('/master-admin?tab=users'); }} className="cursor-pointer group">
              <Card hoverEffect className="flex flex-col justify-between h-full border-brand-500/30 group-hover:border-emerald-400/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Total Workspace Users
                  </span>
                  <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-emerald-400 group-hover:scale-110 transition-transform">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-3xl font-black text-white tracking-tight">
                    {overview?.totalUsers || 0}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-2 font-medium">
                  Distributed under administrators &rarr;
                </p>
              </Card>
            </div>

            <div onClick={() => { setActiveTab('approvals'); router.push('/master-admin?tab=approvals'); }} className="cursor-pointer group">
              <Card hoverEffect className="flex flex-col justify-between h-full border-brand-500/30 group-hover:border-amber-400/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Sign-up Approvals Pending
                  </span>
                  <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-amber-400 group-hover:scale-110 transition-transform">
                    <KeyRound className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-3xl font-black text-white tracking-tight">
                    {pendingRequests.length}
                  </span>
                  {pendingRequests.length > 0 && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md text-amber-300 bg-amber-500/20 border border-amber-500/40 animate-pulse">
                      Action Required
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-2 font-medium">
                  {pendingRequests.length > 0 ? 'Review & authorize candidate accounts →' : 'All accounts authorized'}
                </p>
              </Card>
            </div>

            <div onClick={() => { setActiveTab('watch'); router.push('/master-admin?tab=watch'); }} className="cursor-pointer group">
              <Card hoverEffect className="flex flex-col justify-between h-full border-brand-500/30 group-hover:border-blue-400/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Supervised Projects & Tasks
                  </span>
                  <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-blue-400 group-hover:scale-110 transition-transform">
                    <Eye className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-3xl font-black text-white tracking-tight">
                    {overview?.totalProjects || 0} / {overview?.totalTasks || 0}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-2 font-medium">
                  Observed in read-only mode &rarr;
                </p>
              </Card>
            </div>
          </div>
        </>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="h-64 bg-slate-900/60 rounded-2xl animate-pulse" />
        </div>
      ) : (
        <>
          {/* ============================================================== */}
          {/* TAB 1: ADMINS & WORKFORCE HIERARCHY                            */}
          {/* ============================================================== */}
          {activeTab === 'admins' && (
            selectedAdminId && adminWorkspaceData ? (
              renderAdminWorkspace()
            ) : (
            <div className="space-y-6">
              {/* Controls bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                    <Users className="w-5 h-5 text-brand-400" />
                    <span>Administrator Fleet & Workspace Breakdown</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Total administrators in workspace: <strong className="text-slate-200">{admins.length}</strong>. Click an admin to inspect all team members working under them.
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                    placeholder="Search administrators..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                  />
                </div>
              </div>

              {/* Admins list with expandable team members */}
              <div className="space-y-4">
                {filteredAdmins.map((admin) => {
                  const isExpanded = !!expandedAdmins[admin.id];
                  const userCount = admin.managedUsers?.length || 0;

                  return (
                    <Card key={admin.id} className="p-0 overflow-hidden">
                      {/* Admin Header Section */}
                      <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-850/40">
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          {!admin.isSuperAdmin && (
                            <button
                              onClick={() => toggleAdminAccordion(admin.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition cursor-pointer shrink-0"
                              title={isExpanded ? 'Collapse workspace' : 'Expand workspace'}
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-5 h-5 text-brand-400" />
                              ) : (
                                <ChevronRight className="w-5 h-5 text-slate-400" />
                              )}
                            </button>
                          )}

                          <div
                            className="w-11 h-11 rounded-xl bg-brand-600 avatar-badge flex items-center justify-center font-black text-sm shadow-sm shrink-0 aspect-square"
                            style={{ color: '#FFFFFF', width: '2.75rem', height: '2.75rem', minWidth: '2.75rem', minHeight: '2.75rem', flexShrink: 0 }}
                          >
                            <span className="text-white avatar-badge font-black text-sm" style={{ color: '#FFFFFF' }}>
                              {getInitials(admin.fullName || 'Admin')}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-bold text-slate-100 text-base">{admin.fullName}</h3>
                              {admin.isSuperAdmin && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-400/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40 shadow-xs shrink-0">
                                  <Crown className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                                  Master Admin
                                </span>
                              )}
                              <StatusBadge status={admin.status} />
                            </div>
                            <p className="text-xs text-slate-300 dark:text-slate-400 mt-1 font-medium flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-slate-100 dark:text-slate-200">{admin.email}</span>
                              <span className="text-slate-400 dark:text-slate-500">&bull;</span>
                              <span>{admin.department || 'Operations'}</span>
                              <span className="text-slate-400 dark:text-slate-500">&bull;</span>
                              <span>{admin.jobTitle || 'Administrator'}</span>
                            </p>
                          </div>
                        </div>

                        {/* Admin Action Badges & Buttons */}
                        <div className="flex items-center gap-2 pl-10 md:pl-0 shrink-0">
                          {!admin.isSuperAdmin ? (
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={processingId === admin.id}
                                onClick={() => handleToggleAdminStatus(admin.id, admin.status, admin.fullName)}
                                icon={
                                  admin.status === 'ACTIVE' ? (
                                    <UserX className="w-3.5 h-3.5 text-amber-400" />
                                  ) : (
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                                  )
                                }
                              >
                                {admin.status === 'ACTIVE' ? (
                                  <span className="text-amber-400 font-semibold">Suspend</span>
                                ) : (
                                  <span className="text-emerald-400 font-semibold">Activate</span>
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                disabled={processingId === admin.id}
                                onClick={() => setDeleteAdminModal(admin)}
                                icon={<Trash2 className="w-3.5 h-3.5" />}
                                title="Delete Company Administrator"
                              >
                                Delete
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/10 px-3 py-1 rounded-full border border-amber-300 dark:border-amber-500/30 flex items-center gap-1.5 shadow-xs">
                              <Crown className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                              Platform Sovereign
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Expandable Workspace Accordion (Only for Company Admins) */}
                      {!admin.isSuperAdmin && isExpanded && (
                        <div className="p-5 border-t border-slate-800/80 bg-slate-900/60">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-brand-400" />
                              <span>Workspace Users Assigned to {admin.fullName} ({userCount} members)</span>
                            </h4>
                          </div>

                          {userCount === 0 ? (
                            <div className="p-5 rounded-xl bg-slate-900/40 border border-dashed border-slate-800 text-center text-xs text-slate-400">
                              No workspace users currently assigned to this administrator.
                            </div>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs min-w-[800px]">
                                <thead>
                                  <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider whitespace-nowrap">
                                    <th className="py-2.5 px-3 whitespace-nowrap">Team Member</th>
                                    <th className="py-2.5 px-3 whitespace-nowrap">Department</th>
                                    <th className="py-2.5 px-3 whitespace-nowrap">Job Title</th>
                                    <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                                    <th className="py-2.5 px-3 whitespace-nowrap">Joined</th>
                                    <th className="py-2.5 px-3 text-center whitespace-nowrap">Reassign Hierarchy</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/40">
                                  {admin.managedUsers?.map((u: any) => (
                                    <tr key={u.id} className="hover:bg-slate-800/30 transition">
                                      <td className="py-2.5 px-3 font-medium text-slate-100 flex items-center gap-2.5 whitespace-nowrap">
                                        <div className="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center text-[10px] font-bold shrink-0 aspect-square">
                                          {getInitials(u.fullName || 'User')}
                                        </div>
                                        <div className="min-w-0">
                                          <p className="font-bold text-slate-200">{u.fullName}</p>
                                          <p className="text-[10px] text-slate-400 font-mono">{u.email}</p>
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">{u.department || 'General'}</td>
                                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">{u.jobTitle || 'Team Member'}</td>
                                      <td className="py-2.5 px-3 whitespace-nowrap">
                                        <StatusBadge status={u.status} />
                                      </td>
                                      <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                                        {formatDate(u.createdAt)}
                                      </td>
                                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => {
                                            setReassignModalUser(u);
                                            setSelectedNewAdminId(admin.id);
                                          }}
                                          icon={<ArrowRightLeft className="w-3 h-3 text-brand-400" />}
                                          className="whitespace-nowrap"
                                        >
                                          Reassign Admin
                                        </Button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>

              {/* Unassigned Users Card (if any) */}
              {unassignedUsers.length > 0 && (
                <Card className="p-5 border-amber-500/30">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <span>Unassigned Workspace Members ({unassignedUsers.length})</span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      These users are approved but not yet assigned to any administrator.
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[700px]">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider whitespace-nowrap">
                          <th className="py-2.5 px-3 whitespace-nowrap">User</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Department</th>
                          <th className="py-2.5 px-3 whitespace-nowrap">Job Title</th>
                          <th className="py-2.5 px-3 text-center whitespace-nowrap">Assign Under Admin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/40">
                        {unassignedUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-800/30 transition">
                            <td className="py-2.5 px-3 font-medium text-slate-100 flex items-center gap-2.5 whitespace-nowrap">
                              <div className="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center text-[10px] font-bold shrink-0 aspect-square">
                                {getInitials(u.fullName || 'User')}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-200">{u.fullName}</p>
                                <p className="text-[10px] text-slate-400 font-mono">{u.email}</p>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">{u.department || 'General'}</td>
                            <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">{u.jobTitle || 'Team Member'}</td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => {
                                  setReassignModalUser(u);
                                  setSelectedNewAdminId(admins[0]?.id || '');
                                }}
                                icon={<ArrowRightLeft className="w-3 h-3" />}
                                className="whitespace-nowrap"
                              >
                                Assign to Admin
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
              </div>
            )
          )}

          {/* ============================================================== */}
          {/* TAB 2: ALL PLATFORM USERS / COMPANY ADMINS DIRECTORY           */}
          {/* ============================================================== */}
          {activeTab === 'users' && (
            selectedAdminId && adminWorkspaceData ? (
              renderAdminWorkspace()
            ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                    <Users className="w-5 h-5 text-brand-400" />
                    <span>Company Administrators Platform Directory</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Platform directory of Company Administrators. Click any administrator to inspect all their users, tasks, projects, and full workload.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={allUsersSearch}
                      onChange={(e) => setAllUsersSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loadAllUsers(1)}
                      placeholder="Search administrators..."
                      className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-brand-500"
                    />
                  </div>

                  <div className="w-52">
                    <Select
                      size="sm"
                      value={allUsersRole}
                      onChange={(e) => setAllUsersRole(e.target.value)}
                      options={[
                        { label: 'Company Admins Only', value: 'ADMIN' },
                        { label: 'Employees Only', value: 'USER' },
                        { label: 'All Platform Accounts', value: '' },
                      ]}
                    />
                  </div>

                  <div className="w-40">
                    <Select
                      size="sm"
                      value={allUsersStatus}
                      onChange={(e) => setAllUsersStatus(e.target.value)}
                      options={[
                        { label: 'All Statuses', value: '' },
                        { label: 'Active', value: 'ACTIVE' },
                        { label: 'Inactive', value: 'INACTIVE' },
                        { label: 'Suspended', value: 'SUSPENDED' },
                      ]}
                    />
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => loadAllUsers(1)}
                    disabled={allUsersLoading}
                  >
                    Filter
                  </Button>
                </div>
              </div>

              {allUsersLoading ? (
                <div className="h-64 bg-slate-900/60 rounded-2xl animate-pulse" />
              ) : allUsers.length === 0 ? (
                <Card className="text-center p-12">
                  <p className="text-sm text-slate-400">No administrators found matching your filter criteria.</p>
                </Card>
              ) : (
                <Card className="p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left min-w-[1400px]">
                      <thead className="bg-slate-850 text-slate-400 font-semibold border-b border-slate-800 uppercase tracking-wider text-[10px] whitespace-nowrap">
                        <tr>
                          <th className="py-3 px-4 whitespace-nowrap">User / Admin</th>
                          <th className="py-3 px-4 whitespace-nowrap">Role</th>
                          <th className="py-3 px-4 whitespace-nowrap">Workspace / Organization</th>
                          <th className="py-3 px-4 whitespace-nowrap">Department / Title</th>
                          <th className="py-3 px-4 whitespace-nowrap">Status</th>
                          <th className="py-3 px-4 whitespace-nowrap">Users Under Admin</th>
                          <th className="py-3 px-4 whitespace-nowrap">Joined Date</th>
                          <th className="py-3 px-4 text-center whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {allUsers.map((u) => (
                          <tr
                            key={u.id}
                            className={`hover:bg-slate-800/30 transition ${u.role === 'ADMIN' ? 'cursor-pointer' : ''}`}
                            onClick={() => {
                              if (u.role === 'ADMIN') handleOpenAdminWorkspace(u.id);
                            }}
                          >
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-xl bg-brand-600/30 border border-brand-500/30 text-brand-300 flex items-center justify-center font-bold text-xs shrink-0 aspect-square">
                                  {getInitials(u.fullName || 'User')}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p className="font-bold text-slate-100 truncate">{u.fullName}</p>
                                    {u.userCode && !u.isSuperAdmin && (
                                      <span className="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-brand-500/10 dark:bg-brand-500/20 text-brand-600 dark:text-brand-300 border border-brand-500/30 select-all shrink-0">
                                        {u.userCode}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-400 font-mono truncate">{u.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {u.isSuperAdmin ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-500/40 whitespace-nowrap shrink-0">
                                  <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                                  Master Admin
                                </span>
                              ) : u.role === 'ADMIN' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-brand-500/20 text-brand-300 border border-brand-500/30 whitespace-nowrap shrink-0">
                                  <ShieldCheck className="w-3 h-3 text-brand-400 shrink-0" />
                                  Company Admin
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700 whitespace-nowrap shrink-0">
                                  Employee
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                              {u.isSuperAdmin ? (
                                <span className="text-amber-400 font-medium">Platform Owner</span>
                              ) : u.role === 'ADMIN' ? (
                                <span className="text-brand-300 font-medium">Admin of Own Workspace</span>
                              ) : u.admin ? (
                                <span className="text-slate-200">{u.admin.fullName}&apos;s Company</span>
                              ) : (
                                <span className="text-amber-400/80 font-medium">Unassigned</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                              <p className="font-medium text-slate-200">{u.department || 'General'}</p>
                              <p className="text-[10px] text-slate-400">{u.jobTitle || 'Team Member'}</p>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider whitespace-nowrap inline-flex items-center shrink-0 ${
                                  u.status === 'ACTIVE'
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                    : u.status === 'SUSPENDED'
                                    ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                                    : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                                }`}
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {u.role === 'ADMIN' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-brand-500/20 text-brand-300 border border-brand-500/30 whitespace-nowrap shrink-0">
                                  <Users className="w-3 h-3 text-brand-400 shrink-0" />
                                  {u._count?.managedUsers || 0} Users
                                </span>
                              ) : (
                                <span className="text-slate-500 text-[11px]">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-slate-400 text-[11px] whitespace-nowrap">
                              {formatDate(u.createdAt)}
                            </td>
                            <td className="py-3 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                              {!u.isSuperAdmin && (
                                <div className="flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0">
                                  {u.role === 'ADMIN' && (
                                    <Button
                                      size="sm"
                                      variant="primary"
                                      onClick={() => handleOpenAdminWorkspace(u.id)}
                                      icon={<ArrowRight className="w-3.5 h-3.5" />}
                                    >
                                      Inspect All Data
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={processingId === u.id}
                                    onClick={() => handleToggleUserStatus(u.id, u.status)}
                                    title={u.status === 'ACTIVE' ? 'Suspend Account' : 'Reactivate Account'}
                                  >
                                    {u.status === 'ACTIVE' ? (
                                      <span className="text-amber-400 font-semibold text-[11px]">Suspend</span>
                                    ) : (
                                      <span className="text-emerald-400 font-semibold text-[11px]">Activate</span>
                                    )}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="danger"
                                    onClick={() => (u.role === 'ADMIN' ? setDeleteAdminModal(u) : setDeleteUserModal(u))}
                                    title="Delete Account"
                                  >
                                    Delete
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  {allUsersPagination.pages > 1 && (
                    <div className="p-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 bg-slate-900/40">
                      <span>
                        Page {allUsersPage} of {allUsersPagination.pages} ({allUsersPagination.total} total accounts)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={allUsersPage <= 1}
                          onClick={() => loadAllUsers(allUsersPage - 1)}
                        >
                          Previous
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={allUsersPage >= allUsersPagination.pages}
                          onClick={() => loadAllUsers(allUsersPage + 1)}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              )}
              </div>
            )
          )}

          {/* ============================================================== */}
          {/* TAB 3: SIGN-UP REQUESTS & APPROVALS                            */}
          {/* ============================================================== */}
          {activeTab === 'approvals' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-amber-400" />
                  <span>User Registration Approval Gateway</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Every user who signs up is queued here. They cannot access their dashboard until you review and grant authorization.
                </p>
              </div>

              {pendingRequests.length === 0 ? (
                <Card className="text-center p-12 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-100">All Registration Requests Authorized</h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    There are no pending sign-ups in the queue. When any new person registers, their account request will appear here for your approval.
                  </p>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pendingRequests.map((req) => (
                    <Card key={req.id} className="p-5 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold flex items-center justify-center text-sm shadow-sm shrink-0 aspect-square">
                            {getInitials(req.fullName || 'User')}
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-100 text-base">{req.fullName}</h4>
                            <p className="text-xs text-brand-300 font-mono">{req.email}</p>
                          </div>
                        </div>

                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                          Pending Approval
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-850/60 border border-slate-800 text-xs space-y-1.5">
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Department:</span>
                          <span className="text-slate-200 font-semibold">{req.department || 'Not specified'}</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Job Title:</span>
                          <span className="text-slate-200 font-semibold">{req.jobTitle || 'Team Member'}</span>
                        </div>
                        {req.phone && (
                          <div className="flex items-center justify-between text-slate-400">
                            <span>Phone:</span>
                            <span className="text-slate-200 font-semibold">{req.phone}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Signed Up On:</span>
                          <span className="text-slate-200 font-semibold">
                            {formatDate(req.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          variant="primary"
                          size="sm"
                          className="flex-1"
                          disabled={processingId === req.id}
                          onClick={() => openApproveModal(req)}
                          icon={<CheckCircle2 className="w-4 h-4" />}
                        >
                          Review & Authorize
                        </Button>

                        <Button
                          variant="danger"
                          size="sm"
                          disabled={processingId === req.id}
                          onClick={() => handleRejectCandidate(req.id, req.fullName)}
                          icon={<XCircle className="w-4 h-4" />}
                        >
                          Reject
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              {/* Registration Request & Decision History Section */}
              <div className="pt-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                      <History className="w-5 h-5 text-brand-400" />
                      <span>Registration Requests & Decision History</span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      Historical review of candidate registration requests, authorization decisions, and role assignments.
                    </p>
                  </div>

                  {/* Summary Metric Badges */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      <span>Pending: {historySummary.pending}</span>
                    </span>
                    <span className="px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Approved: {historySummary.approved}</span>
                    </span>
                    <span className="px-3 py-1 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1.5">
                      <XCircle className="w-3.5 h-3.5 text-rose-400" />
                      <span>Rejected: {historySummary.rejected}</span>
                    </span>
                    <span className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold">
                      Total: {historySummary.total}
                    </span>
                  </div>
                </div>

                {/* Filter and Search Bar */}
                <Card className="p-4 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    {/* Search */}
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') loadRequestHistory(1);
                        }}
                        placeholder="Search request history by name, email, department..."
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-brand-500"
                      />
                    </div>

                    {/* Decision Filter Pills */}
                    <div className="flex flex-wrap items-center gap-1.5 pb-1 md:pb-0">
                      {[
                        { key: 'ALL', label: `All (${historySummary.total})` },
                        { key: 'APPROVED', label: `Approved (${historySummary.approved})` },
                        { key: 'REJECTED', label: `Rejected (${historySummary.rejected})` },
                        { key: 'PENDING', label: `Pending (${historySummary.pending})` },
                      ].map((f) => (
                        <button
                          key={f.key}
                          onClick={() => setHistoryDecisionFilter(f.key as any)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                            historyDecisionFilter === f.key
                              ? 'bg-brand-600 text-brand-text shadow-sm'
                              : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => loadRequestHistory(1)}
                        disabled={requestHistoryLoading}
                        icon={<RefreshCw className={`w-3.5 h-3.5 ${requestHistoryLoading ? 'animate-spin' : ''}`} />}
                        title="Refresh History"
                      >
                        Refresh
                      </Button>
                    </div>
                  </div>
                </Card>

                {/* History Table */}
                <Card className="overflow-hidden">
                  {requestHistoryLoading && requestHistory.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400 animate-pulse">
                      Loading user request history...
                    </div>
                  ) : requestHistory.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                      <History className="w-8 h-8 text-slate-600 mx-auto" />
                      <p>No user registration requests found matching your filter criteria.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs min-w-[1200px]">
                        <thead className="whitespace-nowrap">
                          <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider bg-slate-900/50 whitespace-nowrap">
                            <th className="py-3 px-4 whitespace-nowrap">User / Administrator</th>
                            <th className="py-3 px-4 whitespace-nowrap">Department & Title</th>
                            <th className="py-3 px-4 whitespace-nowrap">Submitted</th>
                            <th className="py-3 px-4 whitespace-nowrap">Decision</th>
                            <th className="py-3 px-4 whitespace-nowrap">Granted Role</th>
                            <th className="py-3 px-4 whitespace-nowrap">Users Under Admin</th>
                            <th className="py-3 px-4 whitespace-nowrap">Decided Date</th>
                            <th className="py-3 px-4 text-center whitespace-nowrap">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/40">
                          {requestHistory.map((item) => {
                            const isExpanded = !!expandedHistoryAdmins[item.id];
                            const userCount = item.managedUsers?.length || 0;
                            const isCompanyAdmin = item.role === 'ADMIN';

                            return (
                              <React.Fragment key={item.id}>
                                <tr
                                  onClick={() => isCompanyAdmin && toggleHistoryAdmin(item.id)}
                                  className={`transition ${
                                    isCompanyAdmin ? 'cursor-pointer hover:bg-slate-800/40' : 'hover:bg-slate-800/20'
                                  } ${isExpanded ? 'bg-slate-850/60' : ''}`}
                                >
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <div className="flex items-center gap-2.5">
                                      {isCompanyAdmin ? (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleHistoryAdmin(item.id);
                                          }}
                                          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                                          title={isExpanded ? 'Collapse users' : 'Expand users'}
                                        >
                                          {isExpanded ? (
                                            <ChevronDown className="w-4 h-4 text-brand-400" />
                                          ) : (
                                            <ChevronRight className="w-4 h-4 text-slate-400" />
                                          )}
                                        </button>
                                      ) : (
                                        <div className="w-6" />
                                      )}
                                      <div className="w-8 h-8 rounded-lg bg-brand-600/30 border border-brand-500/30 text-brand-300 flex items-center justify-center text-[10px] font-bold shrink-0 aspect-square" style={{ minWidth: '2rem', minHeight: '2rem' }}>
                                        {getInitials(item.fullName || 'Admin')}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="font-bold text-slate-100 flex items-center gap-1.5 flex-wrap">
                                          <span className="whitespace-nowrap">{item.fullName}</span>
                                          {isCompanyAdmin && (
                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/10 text-brand-400 font-semibold border border-brand-500/20 whitespace-nowrap shrink-0">
                                              Admin
                                            </span>
                                          )}
                                        </p>
                                        <p className="text-[10px] text-slate-400 font-mono truncate">{item.email}</p>
                                        {item.phone && (
                                          <p className="text-[10px] text-slate-400 font-mono truncate">{item.phone}</p>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <p className="font-semibold text-slate-200">{item.department || 'General Operations'}</p>
                                    <p className="text-[11px] text-slate-400">{item.jobTitle || 'Administrator'}</p>
                                  </td>
                                  <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                                    {formatDate(item.createdAt)}
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    {item.decision === 'APPROVED' ? (
                                      <span className="decision-badge decision-approved inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40 whitespace-nowrap shrink-0">
                                        <CheckCircle2 className="w-3 h-3 text-emerald-700 dark:text-emerald-400 shrink-0" />
                                        Approved
                                      </span>
                                    ) : item.decision === 'REJECTED' ? (
                                      <span className="decision-badge decision-rejected inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40 whitespace-nowrap shrink-0">
                                        <XCircle className="w-3 h-3 text-rose-700 dark:text-rose-400 shrink-0" />
                                        Rejected
                                      </span>
                                    ) : (
                                      <span className="decision-badge decision-pending inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40 animate-pulse whitespace-nowrap shrink-0">
                                        <Clock className="w-3 h-3 text-amber-700 dark:text-amber-400 shrink-0" />
                                        Pending Review
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    {item.decision === 'APPROVED' ? (
                                      item.role === 'ADMIN' ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-brand-500/20 text-brand-300 border border-brand-500/30 whitespace-nowrap shrink-0">
                                          <ShieldCheck className="w-3 h-3 text-brand-400 shrink-0" />
                                          Company Admin
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700 whitespace-nowrap shrink-0">
                                          Employee
                                        </span>
                                      )
                                    ) : (
                                      <span className="text-slate-400 italic whitespace-nowrap">
                                        Requested {item.role === 'ADMIN' ? 'Admin' : 'User'}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    {isCompanyAdmin ? (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleHistoryAdmin(item.id);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition bg-brand-500/15 hover:bg-brand-500/25 text-brand-300 border border-brand-500/30 cursor-pointer"
                                        title={isExpanded ? 'Collapse user list' : 'Click to view users under this admin'}
                                      >
                                        <Users className="w-3.5 h-3.5 text-brand-400" />
                                        <span>{userCount} User{userCount === 1 ? '' : 's'}</span>
                                        {isExpanded ? (
                                          <ChevronUp className="w-3.5 h-3.5 text-brand-400 ml-0.5" />
                                        ) : (
                                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
                                        )}
                                      </button>
                                    ) : item.assignedAdmin ? (
                                      <div>
                                        <p className="font-semibold text-slate-200">{item.assignedAdmin.fullName}</p>
                                        <p className="text-[10px] text-slate-400 font-mono">{item.assignedAdmin.email}</p>
                                      </div>
                                    ) : (
                                      <span className="text-slate-400 italic">Unassigned</span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    {item.decidedAt ? (
                                      <div>
                                        <p className="text-slate-300 font-medium">{formatDate(item.decidedAt)}</p>
                                        <p className="text-[10px] text-slate-400">by {item.decidedBy || 'Master Admin'}</p>
                                      </div>
                                    ) : (
                                      <span className="text-amber-400 text-[11px] font-medium">Pending Decision</span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                    <Button
                                      size="sm"
                                      variant="danger"
                                      onClick={() => (item.role === 'ADMIN' ? setDeleteAdminModal(item) : setDeleteUserModal(item))}
                                      title={item.role === 'ADMIN' ? 'Delete Administrator' : 'Delete User'}
                                      className="px-2.5 py-1 text-xs"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 mr-1" />
                                      Delete
                                    </Button>
                                  </td>
                                </tr>

                                {/* Expandable Sub-table Dropdown for Users Under Admin */}
                                {isCompanyAdmin && isExpanded && (
                                  <tr className="bg-slate-900/70 border-y border-brand-500/20">
                                    <td colSpan={8} className="p-0">
                                      <div className="p-4 sm:p-5 space-y-3 bg-slate-900/50 dark:bg-slate-950/60">
                                        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                                          <div className="flex items-center gap-2">
                                            <div className="p-1 rounded-md bg-brand-500/20 text-brand-400 border border-brand-500/30">
                                              <Users className="w-3.5 h-3.5" />
                                            </div>
                                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                                              Workspace Users Registered Under {item.fullName} ({userCount} Member{userCount === 1 ? '' : 's'})
                                            </h4>
                                          </div>
                                          <span className="text-[11px] font-semibold text-slate-400">
                                            {userCount === 0 ? 'No users assigned yet' : `${userCount} active team member${userCount === 1 ? '' : 's'}`}
                                          </span>
                                        </div>

                                        {userCount === 0 ? (
                                          <div className="py-6 px-4 rounded-xl bg-slate-950/40 border border-dashed border-slate-800 text-center text-xs text-slate-400">
                                            No workspace users currently registered under this administrator.
                                          </div>
                                        ) : (
                                          <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-slate-950/50">
                                            <table className="w-full text-left text-xs min-w-[900px]">
                                              <thead className="whitespace-nowrap">
                                                <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[10px] bg-slate-900/60 whitespace-nowrap">
                                                  <th className="py-2.5 px-3 whitespace-nowrap">Team Member</th>
                                                  <th className="py-2.5 px-3 whitespace-nowrap">Department & Title</th>
                                                  <th className="py-2.5 px-3 whitespace-nowrap">Submitted</th>
                                                  <th className="py-2.5 px-3 whitespace-nowrap">Decision</th>
                                                  <th className="py-2.5 px-3 whitespace-nowrap">Role</th>
                                                  <th className="py-2.5 px-3 whitespace-nowrap">Decided Date</th>
                                                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Actions</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-slate-800/40">
                                                {item.managedUsers?.map((u: any) => (
                                                  <tr key={u.id} className="hover:bg-slate-800/30 transition">
                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                      <div className="flex items-center gap-2.5">
                                                        <div className="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center text-[10px] font-bold shrink-0 aspect-square" style={{ minWidth: '1.75rem', minHeight: '1.75rem' }}>
                                                          {getInitials(u.fullName || 'User')}
                                                        </div>
                                                        <div className="min-w-0">
                                                          <p className="font-bold text-slate-200 whitespace-nowrap">{u.fullName}</p>
                                                          <p className="text-[10px] text-slate-400 font-mono truncate">{u.email}</p>
                                                          {u.phone && (
                                                            <p className="text-[10px] text-slate-400 font-mono truncate">{u.phone}</p>
                                                          )}
                                                        </div>
                                                      </div>
                                                    </td>
                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                      <p className="font-semibold text-slate-200">{u.department || 'General Operations'}</p>
                                                      <p className="text-[11px] text-slate-400">{u.jobTitle || 'Team Member'}</p>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                                                      {formatDate(u.createdAt)}
                                                    </td>
                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                      {u.decision === 'APPROVED' ? (
                                                        <span className="decision-badge decision-approved inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40 whitespace-nowrap shrink-0">
                                                          <CheckCircle2 className="w-3 h-3 text-emerald-700 dark:text-emerald-400 shrink-0" />
                                                          Approved
                                                        </span>
                                                      ) : u.decision === 'REJECTED' ? (
                                                        <span className="decision-badge decision-rejected inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40 whitespace-nowrap shrink-0">
                                                          <XCircle className="w-3 h-3 text-rose-700 dark:text-rose-400 shrink-0" />
                                                          Rejected
                                                        </span>
                                                      ) : (
                                                        <span className="decision-badge decision-pending inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40 whitespace-nowrap shrink-0">
                                                          <Clock className="w-3 h-3 text-amber-700 dark:text-amber-400 shrink-0" />
                                                          Pending
                                                        </span>
                                                      )}
                                                    </td>
                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700 whitespace-nowrap shrink-0">
                                                        Employee
                                                      </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 whitespace-nowrap">
                                                      {u.decidedAt ? (
                                                        <div>
                                                          <p className="text-slate-300 font-medium">{formatDate(u.decidedAt)}</p>
                                                          <p className="text-[10px] text-slate-400">by {u.decidedBy || 'Master Admin'}</p>
                                                        </div>
                                                      ) : (
                                                        <span className="text-amber-400 text-[10px] font-medium">Pending Decision</span>
                                                      )}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                      <Button
                                                        size="sm"
                                                        variant="danger"
                                                        onClick={() => setDeleteUserModal(u)}
                                                        title="Delete User"
                                                        className="px-2 py-0.5 text-[11px] h-7"
                                                      >
                                                        <Trash2 className="w-3 h-3 mr-1" />
                                                        Delete
                                                      </Button>
                                                    </td>
                                                  </tr>
                                                ))}
                                              </tbody>
                                            </table>
                                          </div>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Pagination */}
                  {historyPagination.pages > 1 && (
                    <div className="p-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 bg-slate-900/40">
                      <span>
                        Page {historyPage} of {historyPagination.pages} ({historyPagination.total} total requests)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={historyPage <= 1 || requestHistoryLoading}
                          onClick={() => loadRequestHistory(historyPage - 1)}
                        >
                          Previous
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={historyPage >= historyPagination.pages || requestHistoryLoading}
                          onClick={() => loadRequestHistory(historyPage + 1)}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: SYSTEM WATCH DECK (OBSERVE ALL - READ-ONLY)             */}
          {/* ============================================================== */}
          {activeTab === 'watch' && (
            <div className="space-y-6">
              {/* Watch Deck Header Callout */}
              <div className="p-4 rounded-2xl bg-brand-950/60 border border-brand-800/80 flex items-start gap-3 text-xs sm:text-sm text-brand-200">
                <Eye className="w-5 h-5 text-brand-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <p className="font-bold text-brand-100">Live Supervisory Watch Deck &bull; Read-Only Observation</p>
                  <p className="mt-0.5 text-xs text-brand-300/90">
                    As Master Administrator, you can keep watch on all projects and tasks across all teams. To protect sub-administrator workflow integrity, this observation deck is strictly read-only.
                  </p>
                </div>
              </div>

              {/* Sub-tab selection and search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setWatchSubTab('projects')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                      watchSubTab === 'projects'
                        ? 'bg-brand-600 text-brand-text shadow-sm'
                        : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    All Projects ({watchProjects.length})
                  </button>

                  <button
                    onClick={() => setWatchSubTab('tasks')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                      watchSubTab === 'tasks'
                        ? 'bg-brand-600 text-brand-text shadow-sm'
                        : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    All Tasks ({watchTasks.length})
                  </button>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={watchSearch}
                    onChange={(e) => setWatchSearch(e.target.value)}
                    placeholder={`Search ${watchSubTab}...`}
                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              {/* Projects Table View */}
              {watchSubTab === 'projects' && (
                <Card className="p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[900px]">
                      <thead className="whitespace-nowrap">
                        <tr className="border-b border-slate-800 bg-slate-850/50 text-slate-400 uppercase tracking-wider font-semibold whitespace-nowrap">
                          <th className="py-3 px-4 whitespace-nowrap">Project Initiative</th>
                          <th className="py-3 px-4 whitespace-nowrap">Created by Admin</th>
                          <th className="py-3 px-4 whitespace-nowrap">Status</th>
                          <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                          <th className="py-3 px-4 whitespace-nowrap">Tasks</th>
                          <th className="py-3 px-4 whitespace-nowrap">Timeline</th>
                          <th className="py-3 px-4 whitespace-nowrap">Created On</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {filteredWatchProjects.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-slate-400">
                              No projects found matching your search.
                            </td>
                          </tr>
                        ) : (
                          filteredWatchProjects.map((p) => (
                            <tr key={p.id} className="hover:bg-slate-800/30 transition">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <p className="font-bold text-slate-100">{p.name}</p>
                                {p.description && (
                                  <p className="text-[11px] text-slate-400 truncate max-w-xs">{p.description}</p>
                                )}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <p className="font-semibold text-slate-200">{p.createdByName}</p>
                                <p className="text-[10px] text-slate-400 font-mono">{p.createdByEmail}</p>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <StatusBadge status={p.status} />
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <PriorityBadge priority={p.priority} />
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-200 whitespace-nowrap">
                                {p.tasksCount} tasks
                              </td>
                              <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                                {p.endDate ? formatDate(p.endDate) : 'No deadline'}
                              </td>
                              <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                                {formatDate(p.createdAt)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {/* Tasks Table View */}
              {watchSubTab === 'tasks' && (
                <Card className="p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[1000px]">
                      <thead className="whitespace-nowrap">
                        <tr className="border-b border-slate-800 bg-slate-850/50 text-slate-400 uppercase tracking-wider font-semibold whitespace-nowrap">
                          <th className="py-3 px-4 whitespace-nowrap">Task</th>
                          <th className="py-3 px-4 whitespace-nowrap">Project</th>
                          <th className="py-3 px-4 whitespace-nowrap">Assigned Member</th>
                          <th className="py-3 px-4 whitespace-nowrap">Created By Admin</th>
                          <th className="py-3 px-4 whitespace-nowrap">Status</th>
                          <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                          <th className="py-3 px-4 whitespace-nowrap">Due Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {filteredWatchTasks.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-slate-400">
                              No tasks found matching your search.
                            </td>
                          </tr>
                        ) : (
                          filteredWatchTasks.map((t) => (
                            <tr key={t.id} className="hover:bg-slate-800/30 transition">
                              <td className="py-3 px-4 font-semibold text-slate-100 whitespace-nowrap">
                                {t.title}
                              </td>
                              <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                                {t.projectName}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <p className="font-semibold text-slate-200">{t.assigneeName}</p>
                                {t.assigneeEmail && (
                                  <p className="text-[10px] text-slate-400 font-mono">{t.assigneeEmail}</p>
                                )}
                              </td>
                              <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                                {t.createdByName}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <StatusBadge status={t.status} />
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <PriorityBadge priority={t.priority} />
                              </td>
                              <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                                {t.dueDate ? formatDate(t.dueDate) : 'No due date'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: BROADCAST PLATFORM ANNOUNCEMENTS                          */}
          {/* ============================================================== */}
          {activeTab === 'broadcast' && (
            <div className="w-full space-y-8">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-brand-500/15 border border-brand-500/30 text-brand-400 mb-2 shadow-sm">
                  <Megaphone className="w-7 h-7" />
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-100">Broadcast Platform Announcement</h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                  Transmit sovereign platform notifications, maintenance alerts, and policy directives to all Company Admins and employees simultaneously in real time.
                </p>
              </div>

              <Card className="p-6 sm:p-8 space-y-5">
                <form onSubmit={handleSendBroadcast} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                      Announcement Title
                    </label>
                    <input
                      type="text"
                      value={broadcastTitle}
                      onChange={(e) => setBroadcastTitle(e.target.value)}
                      placeholder="e.g., Scheduled Platform Maintenance / Platform Policy Update"
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-brand-500 transition"
                      required
                    />
                  </div>

                  <Select
                    label="Priority Level"
                    value={broadcastPriority}
                    onChange={(e) => setBroadcastPriority(e.target.value as any)}
                    options={[
                      { label: 'Normal Priority', value: 'NORMAL' },
                      { label: 'Urgent Priority (Alerts All Users)', value: 'URGENT' },
                    ]}
                  />

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                      Announcement Content
                    </label>
                    <textarea
                      rows={5}
                      value={broadcastContent}
                      onChange={(e) => setBroadcastContent(e.target.value)}
                      placeholder="Type the message to broadcast across all platform workspaces..."
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-brand-500 transition"
                      required
                    />
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={isBroadcasting}
                      isLoading={isBroadcasting}
                      icon={<Megaphone className="w-4 h-4" />}
                    >
                      Broadcast to Entire Platform
                    </Button>
                  </div>
                </form>
              </Card>

              {/* Broadcast Announcements History Section */}
              <div className="pt-6 border-t border-slate-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                      <History className="w-5 h-5 text-brand-400" />
                      <span>Broadcast Announcements History</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-medium">
                        {broadcastHistory.length} total
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Review all sovereign platform announcements transmitted by Master Administrators.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => loadBroadcastHistory(false)}
                    isLoading={broadcastHistoryLoading}
                    icon={<RefreshCw className={`w-3.5 h-3.5 ${broadcastHistoryLoading ? 'animate-spin' : ''}`} />}
                  >
                    Refresh History
                  </Button>
                </div>

                {broadcastHistoryLoading && broadcastHistory.length === 0 ? (
                  <div className="space-y-3">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-32 bg-slate-900/60 rounded-2xl animate-pulse" />
                    ))}
                  </div>
                ) : broadcastHistory.length === 0 ? (
                  <Card className="p-8 text-center text-slate-400 space-y-2">
                    <Megaphone className="w-8 h-8 mx-auto text-slate-600 opacity-60" />
                    <p className="text-sm font-medium text-slate-300">No platform broadcast announcements yet</p>
                    <p className="text-xs text-slate-500">
                      Announcements broadcasted across all platform workspaces will appear here with delivery details and read metrics.
                    </p>
                  </Card>
                ) : (
                  <div className="space-y-4">
                    {broadcastHistory.map((item) => (
                      <Card
                        key={item.id}
                        className={`p-5 transition-all relative ${
                          item.priority === 'URGENT'
                            ? 'border-rose-500/40 bg-rose-950/10'
                            : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-2 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {item.priority === 'URGENT' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                  <AlertTriangle className="w-3 h-3 text-rose-400" />
                                  Urgent Notice
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-500/15 text-brand-300 border border-brand-500/30">
                                  <Megaphone className="w-3 h-3 text-brand-400" />
                                  Normal Notice
                                </span>
                              )}
                              <h4 className="text-base font-bold text-slate-100 break-words">
                                {item.title}
                              </h4>
                            </div>

                            <p className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
                              <span>
                                Broadcasted by{' '}
                                <strong className="text-slate-200">
                                  {item.author?.fullName || 'Master Administrator'}
                                </strong>
                              </span>
                              <span>•</span>
                              <span>{formatDate(item.publishedAt || item.createdAt)}</span>
                            </p>

                            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                              {item.content}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs border-t border-slate-800/60">
                              <span className="text-slate-400">
                                Read by <span className="font-semibold text-slate-200">{item.readCount ?? 0}</span> platform members
                              </span>
                              <span className="text-slate-500 font-mono text-[11px] uppercase tracking-wider">
                                Status: <span className="text-emerald-400 font-bold">PUBLISHED</span>
                              </span>
                            </div>
                          </div>

                          {/* Delete Action Button */}
                          <div className="sm:self-start">
                            <button
                              type="button"
                              onClick={() => setBroadcastToDelete(item)}
                              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors border border-transparent hover:border-rose-500/20"
                              title="Delete Announcement"
                              aria-label="Delete Announcement"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 7: CREATE & MANAGE MASTER ADMINISTRATORS                   */}
          {/* ============================================================== */}
          {activeTab === 'transfer' && (
            <div className="w-full space-y-6">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 mb-2 shadow-sm">
                  <Crown className="w-7 h-7" />
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-100">Create & Manage Master Administrators</h2>
                <p className="text-xs sm:text-sm text-slate-400 max-w-lg mx-auto">
                  Create another sovereign Master Administrator account or elevate a trusted Company Admin. All Master Admins hold full platform governance, approvals, and supervisory authority.
                </p>
              </div>

              {/* Active Master Administrators Fleet */}
              <Card className="p-6 bg-slate-900/80 border-slate-800">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
                  <div className="flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-400" />
                    <h3 className="text-sm font-bold text-slate-100">
                      Active Master Administrators ({masterAdminsList.length})
                    </h3>
                  </div>
                  <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/10 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-500/30">
                    Platform Sovereigns
                  </span>
                </div>

                <div className={`grid gap-3 ${masterAdminsList.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                  {masterAdminsList.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 flex items-center justify-between gap-3 w-full"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-300 flex items-center justify-center font-bold text-xs shrink-0">
                          {getInitials(m.fullName || 'Master')}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-slate-100 text-xs truncate">{m.fullName}</p>
                            {m.id === user?.id && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-brand-500/20 text-brand-300 border border-brand-500/30 shrink-0">
                                You
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-700 dark:text-slate-300 font-medium truncate">{m.email}</p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {m.jobTitle || 'Master Administrator'} &bull; {m.department || 'Executive'}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-400/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40 shrink-0">
                        <Crown className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                        Master Admin
                      </span>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Mode Toggle Pills */}
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setMasterMode('create')}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                    masterMode === 'create'
                      ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                      : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Create Brand New Master Admin</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMasterMode('promote')}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                    masterMode === 'promote'
                      ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                      : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Elevate Existing Company Admin</span>
                </button>
              </div>

              {/* Mode 1: Create Brand New Master Admin */}
              {masterMode === 'create' ? (
                <Card className="p-4 sm:p-6 md:p-8 space-y-6">
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-amber-300 text-xs sm:text-sm">
                    <Crown className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
                    <div className="leading-relaxed">
                      <p className="font-bold text-amber-200">New Master Administrator Provisioning</p>
                      <p className="mt-0.5 text-xs text-amber-300/90">
                        This creates a new sovereign Master Administrator account. They will be granted full platform administrative access, approval rights, system watch capabilities, and master portal login.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleCreateNewMasterAdmin} className="space-y-4" autoComplete="off">
                    {/* Dummy hidden inputs to absorb browser password-manager autofill */}
                    <input type="text" name="fake_username_prevent_autofill" style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} />
                    <input type="password" name="fake_password_prevent_autofill" style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          name="new_master_admin_fullname"
                          autoComplete="off"
                          required
                          value={newMasterFullName}
                          onChange={(e) => setNewMasterFullName(e.target.value)}
                          placeholder="e.g. Alex Johnson"
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                          Work Email Address *
                        </label>
                        <input
                          type="text"
                          inputMode="email"
                          name="new_master_admin_work_email"
                          id="new_master_admin_work_email"
                          autoComplete="new-password"
                          data-lpignore="true"
                          data-form-type="other"
                          readOnly={!isMasterFormReady}
                          onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                          required
                          value={newMasterEmail}
                          onChange={(e) => setNewMasterEmail(e.target.value)}
                          placeholder="e.g. alex.master@company.com"
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                          New Account Password * (Min. 8 chars)
                        </label>
                        <div className="relative">
                          <input
                            type={showNewMasterPassword ? 'text' : 'password'}
                            name="new_master_admin_password"
                            id="new_master_admin_password"
                            autoComplete="new-password"
                            data-lpignore="true"
                            data-form-type="other"
                            readOnly={!isMasterFormReady}
                            onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                            required
                            minLength={8}
                            value={newMasterPassword}
                            onChange={(e) => setNewMasterPassword(e.target.value)}
                            placeholder="••••••••••••"
                            className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewMasterPassword((prev) => !prev)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition focus:outline-none cursor-pointer p-1"
                            title={showNewMasterPassword ? 'Hide password' : 'Show password'}
                            aria-label={showNewMasterPassword ? 'Hide password' : 'Show password'}
                          >
                            {showNewMasterPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                          Confirm Password *
                        </label>
                        <div className="relative">
                          <input
                            type={showNewMasterConfirmPassword ? 'text' : 'password'}
                            name="new_master_admin_confirm_password"
                            id="new_master_admin_confirm_password"
                            autoComplete="new-password"
                            data-lpignore="true"
                            data-form-type="other"
                            readOnly={!isMasterFormReady}
                            onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                            required
                            minLength={8}
                            value={newMasterConfirmPassword}
                            onChange={(e) => setNewMasterConfirmPassword(e.target.value)}
                            placeholder="••••••••••••"
                            className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewMasterConfirmPassword((prev) => !prev)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition focus:outline-none cursor-pointer p-1"
                            title={showNewMasterConfirmPassword ? 'Hide password' : 'Show password'}
                            aria-label={showNewMasterConfirmPassword ? 'Hide password' : 'Show password'}
                          >
                            {showNewMasterConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                          Department
                        </label>
                        <input
                          type="text"
                          value={newMasterDepartment}
                          onChange={(e) => setNewMasterDepartment(e.target.value)}
                          placeholder="Executive Leadership"
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                          Job Title
                        </label>
                        <input
                          type="text"
                          value={newMasterJobTitle}
                          onChange={(e) => setNewMasterJobTitle(e.target.value)}
                          placeholder="Co-Master Administrator"
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                            Phone (Optional)
                          </label>
                          {newMasterPhone && (
                            <span className={cn('text-xs font-semibold', newMasterPhone.length === 10 ? 'text-emerald-400' : 'text-amber-400')}>
                              {newMasterPhone.length}/10 digits
                            </span>
                          )}
                        </div>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          value={newMasterPhone}
                          onChange={(e) => setNewMasterPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-digit mobile number"
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition"
                        />
                        {newMasterPhone && newMasterPhone.length < 10 && (
                          <p className="mt-1 text-xs text-amber-400 font-medium">
                            {10 - newMasterPhone.length} more digit{10 - newMasterPhone.length > 1 ? 's' : ''} required
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        <span>Enter Your Current Master Password (Security Check) *</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showMasterSecurityPassword ? 'text' : 'password'}
                          name="current_master_security_password"
                          id="current_master_security_password"
                          autoComplete="new-password"
                          data-lpignore="true"
                          data-form-type="other"
                          readOnly={!isMasterFormReady}
                          onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                          required
                          value={masterSecurityPassword}
                          onChange={(e) => setMasterSecurityPassword(e.target.value)}
                          placeholder="Enter your Master Admin password to authorize"
                          className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-slate-900 border border-amber-500/40 text-slate-100 text-sm focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowMasterSecurityPassword((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition focus:outline-none cursor-pointer p-1"
                          title={showMasterSecurityPassword ? 'Hide password' : 'Show password'}
                          aria-label={showMasterSecurityPassword ? 'Hide password' : 'Show password'}
                        >
                          {showMasterSecurityPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      variant="amber"
                      size="lg"
                      className="w-full whitespace-normal text-center py-3 px-4 text-sm sm:text-base font-bold leading-snug cursor-pointer"
                      disabled={isCreatingMaster}
                      isLoading={isCreatingMaster}
                      icon={<Crown className="w-4 h-4 text-slate-950 shrink-0" />}
                    >
                      <span>Create Master Administrator Account</span>
                    </Button>
                  </form>
                </Card>
              ) : (
                <Card className="p-4 sm:p-6 md:p-8 space-y-6">
                  <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-start gap-3 text-blue-300 text-xs sm:text-sm">
                    <ShieldCheck className="w-5 h-5 shrink-0 text-blue-400 mt-0.5" />
                    <div className="leading-relaxed">
                      <p className="font-bold text-blue-200">Elevate Existing Company Administrator</p>
                      <p className="mt-0.5 text-xs text-blue-300/90">
                        Promote an approved Company Administrator to Master Administrator. They will retain their existing account and gain sovereign Master privileges across the platform.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handlePromoteToMasterAdmin} className="space-y-4" autoComplete="off">
                    <input type="text" name="fake_username_prevent_autofill_2" style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} />
                    <input type="password" name="fake_password_prevent_autofill_2" style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} />
                    <div>
                      <Select
                        label="Select Company Administrator to Elevate"
                        required
                        searchable
                        value={promoteAdminId}
                        onChange={(e) => setPromoteAdminId(e.target.value)}
                        placeholder="-- Choose an active Company Administrator --"
                        options={[
                          { label: '-- Choose an active Company Administrator --', value: '' },
                          ...admins
                            .filter((a) => !a.isSuperAdmin && a.status === 'ACTIVE')
                            .map((admin) => ({
                              label: `${admin.fullName} (${admin.email})`,
                              value: admin.id,
                              description: `${admin.department || 'Operations'} • ${admin.managedUsers?.length || 0} users`,
                            })),
                        ]}
                      />
                      {admins.filter((a) => !a.isSuperAdmin && a.status === 'ACTIVE').length === 0 && (
                        <p className="mt-1 text-xs text-rose-400">
                          No active Company Administrators available to elevate. You can create a new Master Admin directly above.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-2 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        <span>Enter Your Current Master Password (Security Check) *</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showPromoteMasterPassword ? 'text' : 'password'}
                          name="promote_master_security_password"
                          id="promote_master_security_password"
                          autoComplete="new-password"
                          data-lpignore="true"
                          data-form-type="other"
                          readOnly={!isMasterFormReady}
                          onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                          required
                          value={promoteMasterPassword}
                          onChange={(e) => setPromoteMasterPassword(e.target.value)}
                          placeholder="Enter your Master Admin password to authorize"
                          className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-slate-900 border border-amber-500/40 text-slate-100 text-sm focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPromoteMasterPassword((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition focus:outline-none cursor-pointer p-1"
                          title={showPromoteMasterPassword ? 'Hide password' : 'Show password'}
                          aria-label={showPromoteMasterPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPromoteMasterPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      className="w-full whitespace-normal text-center py-3 px-4 text-sm sm:text-base font-bold leading-snug cursor-pointer"
                      disabled={!promoteAdminId || !promoteMasterPassword || isPromotingMaster}
                      isLoading={isPromotingMaster}
                      icon={<ShieldCheck className="w-4 h-4 shrink-0" />}
                    >
                      <span>Elevate to Master Administrator</span>
                    </Button>
                  </form>
                </Card>
              )}
            </div>
          )}
        </>
      )}

      {/* Review & Authorize Registration Request Modal */}
      {approveModalRequest && (
        <Modal
          isOpen={!!approveModalRequest}
          onClose={() => setApproveModalRequest(null)}
          title="Authorize User Registration"
          maxWidth="md"
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-850/80 border border-slate-800 text-xs space-y-1.5">
              <p className="text-slate-200 font-bold text-sm">{approveModalRequest.fullName}</p>
              <p className="text-brand-300 font-mono text-xs">{approveModalRequest.email}</p>
              <p className="text-slate-400">
                Department: <span className="text-slate-200">{approveModalRequest.department || 'Not specified'}</span> &bull; 
                Job Title: <span className="text-slate-200">{approveModalRequest.jobTitle || 'Team Member'}</span>
              </p>
            </div>

            {/* Select Role */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#052659] dark:text-slate-300">
                  Assign Workspace Role
                </label>
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold shadow-sm"
                  style={{
                    backgroundColor: approveRole === 'USER' ? '#EFF6FF' : '#EEF2FF',
                    border: `1px solid ${approveRole === 'USER' ? '#BFDBFE' : '#C7D2FE'}`,
                    color: approveRole === 'USER' ? '#1D4ED8' : '#4338CA',
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full animate-pulse"
                    style={{ backgroundColor: approveRole === 'USER' ? '#2563EB' : '#4F46E5' }}
                  />
                  <span>
                    Selected: <strong className="font-extrabold">{approveRole === 'USER' ? 'Workspace Member' : 'Administrator'}</strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Workspace Member Option */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={approveRole === 'USER'}
                  onClick={() => setApproveRole('USER')}
                  className={cn(
                    'relative p-3.5 rounded-xl border-2 text-left cursor-pointer transition-all duration-200 group',
                    'hover:-translate-y-0.5 hover:shadow-md',
                    approveRole === 'USER'
                      ? 'border-blue-600 dark:border-blue-400 shadow-sm ring-2 ring-blue-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-850'
                  )}
                  style={{
                    backgroundColor: approveRole === 'USER' ? 'rgba(219, 234, 254, 0.45)' : undefined,
                    borderColor: approveRole === 'USER' ? '#2563EB' : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all shadow-xs"
                        style={
                          approveRole === 'USER'
                            ? { backgroundColor: '#DBEAFE', border: '1px solid #BFDBFE', color: '#1D4ED8' }
                            : { backgroundColor: '#F1F5F9', border: '1px solid #E2E8F0', color: '#4B5563' }
                        }
                      >
                        <User className="w-4 h-4" style={{ strokeWidth: 2.2 }} />
                      </div>
                      <p
                        className="font-bold text-xs"
                        style={{ color: approveRole === 'USER' ? '#052659' : '#334155' }}
                      >
                        Workspace Member
                      </p>
                    </div>

                    {/* Radio / Selection Circle */}
                    {approveRole === 'USER' ? (
                      <div
                        className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 shadow-sm"
                        style={{ backgroundColor: '#2563EB' }}
                      >
                        <Check className="w-2.5 h-2.5" style={{ stroke: '#FFFFFF', color: '#FFFFFF', strokeWidth: 3.5 }} />
                      </div>
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600 group-hover:border-slate-400 shrink-0 mt-0.5" />
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Works under an assigned administrator
                  </p>
                </button>

                {/* Administrator Option */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={approveRole === 'ADMIN'}
                  onClick={() => setApproveRole('ADMIN')}
                  className={cn(
                    'relative p-3.5 rounded-xl border-2 text-left cursor-pointer transition-all duration-200 group',
                    'hover:-translate-y-0.5 hover:shadow-md',
                    approveRole === 'ADMIN'
                      ? 'border-indigo-600 dark:border-indigo-400 shadow-sm ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-850'
                  )}
                  style={{
                    backgroundColor: approveRole === 'ADMIN' ? 'rgba(224, 231, 255, 0.45)' : undefined,
                    borderColor: approveRole === 'ADMIN' ? '#4F46E5' : undefined,
                  }}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all shadow-xs"
                        style={
                          approveRole === 'ADMIN'
                            ? { backgroundColor: '#E0E7FF', border: '1px solid #C7D2FE', color: '#4338CA' }
                            : { backgroundColor: '#F1F5F9', border: '1px solid #E2E8F0', color: '#4B5563' }
                        }
                      >
                        <ShieldCheck className="w-4 h-4" style={{ strokeWidth: 2.2 }} />
                      </div>
                      <p
                        className="font-bold text-xs"
                        style={{ color: approveRole === 'ADMIN' ? '#1E1B4B' : '#334155' }}
                      >
                        Administrator
                      </p>
                    </div>

                    {/* Radio / Selection Circle */}
                    {approveRole === 'ADMIN' ? (
                      <div
                        className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 shadow-sm"
                        style={{ backgroundColor: '#4F46E5' }}
                      >
                        <Check className="w-2.5 h-2.5" style={{ stroke: '#FFFFFF', color: '#FFFFFF', strokeWidth: 3.5 }} />
                      </div>
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-slate-600 group-hover:border-slate-400 shrink-0 mt-0.5" />
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Can manage team members & projects
                  </p>
                </button>
              </div>
            </div>

            {/* If USER, select which Admin they work under */}
            {approveRole === 'USER' && (
              <Select
                label="Assign Under Which Administrator?"
                searchable
                value={approveAdminId}
                onChange={(e) => setApproveAdminId(e.target.value)}
                placeholder="-- Leave Unassigned for now --"
                options={[
                  { label: '-- Leave Unassigned for now --', value: '' },
                  ...admins.map((adm) => ({
                    label: `${adm.fullName} (${adm.email})${adm.isSuperAdmin ? ' [Master Admin]' : ''}`,
                    value: adm.id,
                    description: `${adm.managedUsersCount || adm.managedUsers?.length || 0} users`,
                  })),
                ]}
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setApproveModalRequest(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isApproving}
                isLoading={isApproving}
                onClick={handleConfirmApproval}
                icon={<CheckCircle2 className="w-4 h-4" />}
              >
                Authorize & Activate Account
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* User Reassignment Modal */}
      {reassignModalUser && (
        <Modal
          isOpen={!!reassignModalUser}
          onClose={() => setReassignModalUser(null)}
          title="Reassign Workspace User to Administrator"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-300">
              Reassign <span className="font-bold text-slate-100">{reassignModalUser.fullName}</span> ({reassignModalUser.email}) to work under a different administrator:
            </p>

            <Select
              label="Target Administrator"
              searchable
              value={selectedNewAdminId}
              onChange={(e) => setSelectedNewAdminId(e.target.value)}
              options={[
                { label: '-- No Administrator (Unassigned) --', value: '__unassigned' },
                ...admins.map((adm) => ({
                  label: `${adm.fullName} (${adm.email})${adm.isSuperAdmin ? ' [Master Admin]' : ''}`,
                  value: adm.id,
                })),
              ]}
            />

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReassignModalUser(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isReassigning}
                isLoading={isReassigning}
                onClick={handleConfirmReassign}
              >
                Confirm Reassignment
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete User Confirmation Modal */}
      {deleteUserModal && (
        <Modal
          isOpen={!!deleteUserModal}
          onClose={() => setDeleteUserModal(null)}
          title="Delete Platform User Account"
        >
          <div className="space-y-4 text-left">
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs">
              <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
              <div>
                <p className="font-bold text-rose-200">Irreversible Action</p>
                <p className="mt-0.5">
                  Are you sure you want to permanently delete the account of:
                </p>
                <p className="mt-1 font-bold text-white">
                  {deleteUserModal.fullName} ({deleteUserModal.email})
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              This will remove their profile and safely reassign their projects and tasks. This operation cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteUserModal(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={isDeletingUser}
                isLoading={isDeletingUser}
                onClick={handleConfirmDeleteUser}
              >
                Yes, Delete User Account
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Company Administrator Confirmation Modal */}
      {deleteAdminModal && (
        <Modal
          isOpen={!!deleteAdminModal}
          onClose={() => setDeleteAdminModal(null)}
          title="Delete Company Administrator"
        >
          <div className="space-y-4 text-left">
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs">
              <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
              <div>
                <p className="font-bold text-rose-200">Irreversible Action</p>
                <p className="mt-0.5">
                  Are you sure you want to permanently delete the Company Administrator account of:
                </p>
                <p className="mt-1 font-bold text-white">
                  {deleteAdminModal.fullName} ({deleteAdminModal.email})
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-xs text-slate-300 space-y-1.5">
              <p className="font-semibold text-slate-200">Platform Safeguards Applied:</p>
              <ul className="list-disc list-inside space-y-1 text-slate-400">
                <li>Workspace users under this admin will be moved to <span className="text-amber-400 font-semibold">Unassigned</span> so they can be reassigned.</li>
                <li>Created projects and tasks will be preserved under the Master Admin.</li>
                <li>All historical records will be retained.</li>
              </ul>
            </div>

            <p className="text-xs text-slate-400">
              This action cannot be undone. All active sessions for this administrator will be terminated.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteAdminModal(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={isDeletingAdmin}
                isLoading={isDeletingAdmin}
                onClick={handleConfirmDeleteAdmin}
                icon={<Trash2 className="w-3.5 h-3.5" />}
              >
                Yes, Delete Administrator
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Broadcast Announcement Modal */}
      {broadcastToDelete && (
        <Modal
          isOpen={!!broadcastToDelete}
          onClose={() => setBroadcastToDelete(null)}
          title="Delete Platform Broadcast Announcement"
        >
          <div className="space-y-4 text-left">
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-300 text-xs">
              <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
              <div>
                <p className="font-bold text-rose-200">Irreversible Action</p>
                <p className="mt-0.5">
                  Are you sure you want to permanently delete this sovereign broadcast announcement?
                </p>
                <p className="mt-1 font-bold text-white">
                  &ldquo;{broadcastToDelete.title}&rdquo;
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              This announcement will be permanently removed from all Company Admin and employee announcement feeds and notification counters across all platform workspaces immediately.
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBroadcastToDelete(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={deletingBroadcast}
                isLoading={deletingBroadcast}
                onClick={handleDeleteBroadcast}
                icon={<Trash2 className="w-3.5 h-3.5" />}
              >
                Yes, Delete Announcement
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
