import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import ApiService from '../services/api';
import socketService from '../services/socket';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [activeUsersCount, setActiveUsersCount] = useState(1);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [toasts, setToasts] = useState([]);
  const [liveAnalysisProgress, setLiveAnalysisProgress] = useState(null);

  // Add toast helper
  const addToast = useCallback((message, type = 'info', duration = 4000) => {
    const id = Date.now() + Math.random().toString(36).substring(2, 7);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Fetch initial data
  const refreshProjects = useCallback(async () => {
    try {
      const data = await ApiService.getProjects();
      setProjects(data);
      if (!activeProject && data.length > 0) {
        setActiveProject(data[0]);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    }
  }, [activeProject]);

  const refreshNotifications = useCallback(async () => {
    try {
      const notifs = await ApiService.getNotifications();
      setNotifications(notifs);
      setUnreadCount(notifs.filter((n) => !n.read).length);
    } catch (err) {
      console.warn('Failed to load notifications:', err);
    }
  }, []);

  useEffect(() => {
    // Load current user
    ApiService.getMe()
      .then((u) => {
        setUser(u);
        socketService.connect(u.id);
      })
      .catch((err) => {
        console.warn('Error fetching me, using fallback researcher:', err);
        setUser({ id: 'default-researcher', username: 'AI Safety Researcher', role: 'Lead Researcher' });
        socketService.connect('default-researcher');
      });

    refreshProjects();
    refreshNotifications();

    // Socket listeners for real-time syncing
    const unsubUsers = socketService.on('active_users', (data) => {
      if (data?.count !== undefined) setActiveUsersCount(data.count || 1);
    });

    const unsubProgress = socketService.on('analysis_progress', (data) => {
      setLiveAnalysisProgress(data);
    });

    const unsubStarted = socketService.on('analysis_started', (data) => {
      addToast(`Visual analysis started [${data.mode}]`, 'info');
    });

    const unsubCompleted = socketService.on('analysis_completed', (data) => {
      setLiveAnalysisProgress(null);
      addToast(`Visual analysis completed successfully!`, 'success');
      refreshNotifications();
    });

    const unsubProjectCreated = socketService.on('project_created', (data) => {
      setProjects((prev) => [data, ...prev.filter((p) => p.id !== data.id)]);
      addToast(`New project created: "${data.name}"`, 'info');
    });

    const unsubProjectUpdated = socketService.on('project_updated', (data) => {
      setProjects((prev) => prev.map((p) => (p.id === data.id ? { ...p, ...data } : p)));
    });

    const unsubProjectDeleted = socketService.on('project_deleted', (data) => {
      setProjects((prev) => prev.filter((p) => p.id !== data.id));
    });

    const unsubNotification = socketService.on('notification', (data) => {
      setNotifications((prev) => [data, ...prev]);
      setUnreadCount((c) => c + 1);
      addToast(data.message || data.title, data.type || 'info');
    });

    return () => {
      unsubUsers();
      unsubProgress();
      unsubStarted();
      unsubCompleted();
      unsubProjectCreated();
      unsubProjectUpdated();
      unsubProjectDeleted();
      unsubNotification();
    };
  }, [addToast, refreshNotifications, refreshProjects]);

  const selectProject = useCallback((project) => {
    setActiveProject(project);
    socketService.joinProject(project.id);
    addToast(`Switched workspace to "${project.name}"`, 'info', 2000);
  }, [addToast]);

  const markAllNotificationsRead = useCallback(async () => {
    try {
      await ApiService.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: 1 })));
      setUnreadCount(0);
    } catch (err) {
      console.warn('Failed to mark all read:', err);
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        projects,
        activeProject,
        selectProject,
        refreshProjects,
        activeUsersCount,
        notifications,
        unreadCount,
        markAllNotificationsRead,
        activeTab,
        setActiveTab,
        toasts,
        addToast,
        removeToast,
        liveAnalysisProgress,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
}
