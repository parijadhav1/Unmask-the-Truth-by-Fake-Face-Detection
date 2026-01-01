
import React, { useState, useEffect, useRef } from 'react';
import LoginPage from './components/LoginPage';
import SignupPage from './components/SignupPage';
import ServicesPage from './components/ServicesPage';
import AboutPage from './components/AboutPage';
import ContactPage from './components/ContactPage';
import ImageDetectionPage from './components/ImageDetectionPage';
import VideoDetectionPage from './components/VideoDetectionPage';
import LiveDetectionPage from './components/LiveDetectionPage';
import UserHistoryPage from './components/UserHistoryPage';
import HomePage from './components/HomePage';
import Modal from './components/Modal';
import Spinner from './components/Spinner';
import { UserCircleIcon, ChartBarIcon, HistoryIcon, FullscreenIcon, MinimizeIcon, CameraIcon, SunIcon, MoonIcon, ChatBubbleIcon, DocumentDownloadIcon } from './components/IconComponents';
import type { AnalysisHistoryItem, AnalysisResult, LoginRecord, CurrentUser, ContactMessage } from './types';
import * as dbService from './services/dbService';


export type Page = 'home' | 'login' | 'signup' | 'services' | 'about' | 'contact' | 'imageDetection' | 'videoDetection' | 'liveDetection' | 'userHistory';

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [redirectPage, setRedirectPage] = useState<Page | null>(null);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [globalAnalysisHistory, setGlobalAnalysisHistory] = useState<AnalysisHistoryItem[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginRecord[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [isLoginErrorModalOpen, setIsLoginErrorModalOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark'); 
  const [profilePictures, setProfilePictures] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profilePicInputRef = useRef<HTMLInputElement>(null);

  const isLoggedIn = !!currentUser;

  // Load initial data from IndexedDB
  useEffect(() => {
    const loadData = async () => {
      try {
        const [
          loadedUsers,
          loadedAnalysisHistory,
          loadedLoginHistory,
          loadedContactMessages,
          loadedCurrentUser,
          loadedProfilePictures,
          loadedTheme
        ] = await Promise.all([
          dbService.getAllItems<any>('users'),
          dbService.getAllItems<AnalysisHistoryItem>('analysisHistory'),
          dbService.getAllItems<LoginRecord>('loginHistory'),
          dbService.getAllItems<ContactMessage>('contactMessages'),
          dbService.getState<CurrentUser | null>('currentUser'),
          dbService.getState<Record<string, string>>('profilePictures'),
          dbService.getState<'light' | 'dark'>('theme')
        ]);

        setUsers(loadedUsers);
        setGlobalAnalysisHistory(loadedAnalysisHistory);
        setLoginHistory(loadedLoginHistory);
        setContactMessages(loadedContactMessages);
        setCurrentUser(loadedCurrentUser || null);
        setProfilePictures(loadedProfilePictures || {});
        setTheme(loadedTheme || 'dark');
      } catch (error) {
        console.error("Failed to load data from IndexedDB", error);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
        if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
            setIsProfileMenuOpen(false);
        }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
        document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    if (!isLoading) {
        dbService.setState('theme', theme);
    }
  }, [theme, isLoading]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const enterFullscreen = () => {
    if (document.fullscreenElement) return;
    document.documentElement.requestFullscreen().catch(err => {
      console.error(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
    });
  };

  const exitFullscreen = () => {
    if (!document.fullscreenElement) return;
    document.exitFullscreen();
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      enterFullscreen();
    } else {
      exitFullscreen();
    }
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
    setIsProfileMenuOpen(false);
  };

  const navigateTo = (page: Page) => {
    window.scrollTo(0, 0);
    
    const protectedPages: Page[] = ['imageDetection', 'videoDetection', 'liveDetection', 'userHistory'];

    if (protectedPages.includes(page) && !isLoggedIn) {
      setRedirectPage(page);
      setCurrentPage('login');
    } else {
      setCurrentPage(page);
    }
    
    setIsProfileMenuOpen(false);
  }
  
  const doLogin = (user: CurrentUser) => {
    setCurrentUser(user);
    if (redirectPage) {
      navigateTo(redirectPage);
      setRedirectPage(null);
    } else {
      navigateTo('home');
    }
  }

  const handleLogout = async () => {
    setCurrentUser(null);
    await dbService.setState('currentUser', null);
    setRedirectPage(null);
    navigateTo('home');
  };

  // Replaces Google Drive Connect with Local Export
  const handleExportData = () => {
    if (!currentUser) return;

    // Filter data based on role (Admin gets everything, User gets their own)
    const isAdmin = currentUser.role === 'admin';
    
    const exportData = {
        user: currentUser,
        exportedAt: new Date().toLocaleString(),
        analysisHistory: isAdmin 
            ? globalAnalysisHistory 
            : globalAnalysisHistory.filter(item => item.userEmail === currentUser.email),
        loginHistory: isAdmin
            ? loginHistory
            : loginHistory.filter(item => item.userEmail === currentUser.email),
        messages: isAdmin ? contactMessages : []
    };

    const jsonString = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `deepfake_detector_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setIsProfileMenuOpen(false);
  };

  const handleAnalysisComplete = async (result: AnalysisResult, previewUrl: string, type: 'image' | 'video') => {
    if (!currentUser) return;
    const newHistoryItem: AnalysisHistoryItem = {
      id: new Date().toISOString(),
      userEmail: currentUser.email,
      type,
      result,
      previewUrl,
      date: new Date().toLocaleString()
    };
    
    const updatedHistory = [newHistoryItem, ...globalAnalysisHistory];
    setGlobalAnalysisHistory(updatedHistory);
    await dbService.addItem('analysisHistory', newHistoryItem);
  };

  const handleContactSubmit = async (data: { name: string, email: string, message: string }) => {
      const newMessage: ContactMessage = {
          id: new Date().toISOString(),
          name: data.name,
          email: data.email,
          message: data.message,
          date: new Date().toLocaleString()
      };
      setContactMessages([newMessage, ...contactMessages]);
      await dbService.addItem('contactMessages', newMessage);
  };

  const handleLogin = async (credentials: {email: string, password: string}) => {
    if (credentials.email === 'admin@gmail.com' && credentials.password === 'admin789') {
      const adminUser = { name: 'Admin User', email: 'admin@gmail.com', role: 'admin' as const };
      doLogin(adminUser);
      await dbService.setState('currentUser', adminUser);
      return;
    }
    
    const user = users.find(u => u.email === credentials.email && u.password === credentials.password);
    if (user) {
      const loginRecord = { userEmail: user.email, loginDate: new Date().toLocaleString() };
      const updatedLoginHistory = [...loginHistory, loginRecord];
      setLoginHistory(updatedLoginHistory);
      await dbService.addItem('loginHistory', loginRecord);
      const loggedInUser = { name: user.name, email: user.email, role: 'user' as const };
      doLogin(loggedInUser);
      await dbService.setState('currentUser', loggedInUser);
    } else {
      setIsLoginErrorModalOpen(true);
    }
  };

  const handleSignup = async (newUser: any) => {
    if (users.some(u => u.email === newUser.email)) {
      alert("An account with this email already exists.");
      return;
    }
    await dbService.addItem('users', newUser);
    setUsers(prev => [...prev, newUser]);
    
    const loginRecord = { userEmail: newUser.email, loginDate: new Date().toLocaleString() };
    await dbService.addItem('loginHistory', loginRecord);
    setLoginHistory(prev => [...prev, loginRecord]);
    
    const signedUpUser = { name: newUser.name, email: newUser.email, role: 'user' as const };
    await dbService.setState('currentUser', signedUpUser);
    doLogin(signedUpUser);
  };

  const handleModalSignup = () => {
    setIsLoginErrorModalOpen(false);
    navigateTo('signup');
  };

  const handleProfilePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && currentUser) {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onloadend = async () => {
            const newProfilePictures = { ...profilePictures, [currentUser.email]: reader.result as string };
            setProfilePictures(newProfilePictures);
            await dbService.setState('profilePictures', newProfilePictures);
        };
        reader.readAsDataURL(file);
    }
    setIsProfileMenuOpen(false);
  };
  
  const triggerProfilePicChange = () => {
      profilePicInputRef.current?.click();
  };

  const userProfilePic = currentUser ? profilePictures[currentUser.email] : null;
  
  const renderPage = () => {
    switch (currentPage) {
      case 'home': return <HomePage onNavigate={navigateTo} isLoggedIn={isLoggedIn} isFullscreen={isFullscreen} />;
      case 'login': return <LoginPage onNavigateToSignup={() => navigateTo('signup')} onLogin={handleLogin} fromRedirect={!!redirectPage} />;
      case 'signup': return <SignupPage onNavigateToLogin={() => navigateTo('login')} onSignup={handleSignup} fromRedirect={!!redirectPage} />;
      case 'services': return <ServicesPage onNavigate={navigateTo} isFullscreen={isFullscreen} />;
      case 'about': return <AboutPage onNavigate={navigateTo} isFullscreen={isFullscreen} />;
      case 'contact': return <ContactPage isFullscreen={isFullscreen} onSubmit={handleContactSubmit} />;
      case 'imageDetection': return <ImageDetectionPage onAnalysisComplete={handleAnalysisComplete} enterFullscreen={enterFullscreen} exitFullscreen={exitFullscreen} isFullscreen={isFullscreen} />;
      case 'videoDetection': return <VideoDetectionPage onAnalysisComplete={handleAnalysisComplete} enterFullscreen={enterFullscreen} exitFullscreen={exitFullscreen} isFullscreen={isFullscreen} />;
      case 'liveDetection': return <LiveDetectionPage onAnalysisComplete={handleAnalysisComplete} enterFullscreen={enterFullscreen} exitFullscreen={exitFullscreen} isFullscreen={isFullscreen} />;
      case 'userHistory':
        if (currentUser?.role === 'admin') {
          return <UserHistoryPage history={globalAnalysisHistory} loginHistory={loginHistory} messages={contactMessages} isAdmin={true} isFullscreen={isFullscreen} />;
        }
        const userHistory = globalAnalysisHistory.filter(item => item.userEmail === currentUser?.email);
        return <UserHistoryPage history={userHistory} isAdmin={false} isFullscreen={isFullscreen} />;
      default: return <HomePage onNavigate={navigateTo} isLoggedIn={isLoggedIn} isFullscreen={isFullscreen}/>;
    }
  };
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-950">
        <Spinner className="w-16 h-16 text-cyan-500" />
      </div>
    );
  }

  const navContainerClasses = `flex items-center justify-between ${isFullscreen ? 'w-full' : 'max-w-7xl mx-auto'}`;
  const footerContainerClasses = `text-center text-sm text-gray-400 ${isFullscreen ? 'w-full' : 'max-w-7xl mx-auto'}`;

  return (
    <div className={`font-sans antialiased min-h-screen flex flex-col selection:bg-fuchsia-500 selection:text-white transition-colors duration-300 ${theme === 'dark' ? 'bg-gray-950 text-white' : 'bg-gray-50 text-gray-900'}`}>
      <header className={`py-4 px-4 sm:px-6 lg:px-8 border-b backdrop-blur-md sticky top-0 z-40 transition-colors duration-300 ${theme === 'dark' ? 'bg-gray-900/90 border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.3)]' : 'bg-white/90 border-cyan-200 shadow-sm'}`}>
        <nav className={navContainerClasses}>
          <div className="text-xl font-bold cursor-pointer text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-fuchsia-500 drop-shadow-[0_0_5px_rgba(6,182,212,0.8)]" onClick={() => navigateTo('home')}>Media Forensics & Verification AI</div>
          <div className="hidden md:flex items-center space-x-6 lg:space-x-8">
            <a href="#" onClick={(e) => { e.preventDefault(); navigateTo('home'); }} className={`relative group transition-colors py-2 ${theme === 'dark' ? 'text-cyan-100 hover:text-cyan-400' : 'text-gray-600 hover:text-cyan-600'}`}>
              Home
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-cyan-400 rounded-full transition-all duration-300 group-hover:w-full shadow-[0_0_8px_rgba(34,211,238,0.8)]"></span>
            </a>
            <a href="#" onClick={(e) => { e.preventDefault(); navigateTo('services'); }} className={`relative group transition-colors py-2 ${theme === 'dark' ? 'text-cyan-100 hover:text-cyan-400' : 'text-gray-600 hover:text-cyan-600'}`}>
              Services
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-cyan-400 rounded-full transition-all duration-300 group-hover:w-full shadow-[0_0_8px_rgba(34,211,238,0.8)]"></span>
            </a>
            <a href="#" onClick={(e) => { e.preventDefault(); navigateTo('about'); }} className={`relative group transition-colors py-2 ${theme === 'dark' ? 'text-cyan-100 hover:text-cyan-400' : 'text-gray-600 hover:text-cyan-600'}`}>
              Help
              <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-cyan-400 rounded-full transition-all duration-300 group-hover:w-full shadow-[0_0_8px_rgba(34,211,238,0.8)]"></span>
            </a>
            <div className={`h-6 w-px ${theme === 'dark' ? 'bg-cyan-800' : 'bg-gray-300'}`}></div>
            <div className="flex items-center space-x-4">
              {isLoggedIn ? (
                <>
                  <div className="relative" ref={profileMenuRef}>
                      <button onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)} className={`transition-colors p-1 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-400 border ${theme === 'dark' ? 'text-cyan-200 hover:text-cyan-50 focus:ring-offset-gray-900 border-cyan-500/30' : 'text-gray-600 hover:text-gray-900 focus:ring-offset-white border-gray-300'}`} aria-label="View profile">
                         {userProfilePic ? (
                            <img src={userProfilePic} alt="Profile" className="w-8 h-8 rounded-full object-cover" />
                          ) : (
                            <UserCircleIcon className="w-8 h-8" />
                          )}
                      </button>
                      {isProfileMenuOpen && (
                        <div className={`absolute right-0 mt-2 w-64 backdrop-blur-xl border rounded-md shadow-lg py-1 ring-1 ring-black ring-opacity-5 origin-top-right animate-in fade-in-25 slide-in-from-top-2 duration-200 z-50 ${theme === 'dark' ? 'bg-gray-900/95 border-cyan-500/50 shadow-[0_0_20px_rgba(6,182,212,0.3)]' : 'bg-white border-gray-200'}`}>
                          <div className={`px-4 py-3 ${theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
                              <p className={`text-sm font-semibold ${theme === 'dark' ? 'text-cyan-50' : 'text-gray-900'}`} role="none">{currentUser?.name}</p>
                              <p className={`text-sm truncate ${theme === 'dark' ? 'text-cyan-400' : 'text-gray-500'}`} role="none">{currentUser?.email}</p>
                          </div>
                          <div className={`border-t my-1 ${theme === 'dark' ? 'border-cyan-900/50' : 'border-gray-100'}`}></div>
                          
                          <a href="#" onClick={(e) => { e.preventDefault(); navigateTo('services');}} className={`flex items-center w-full text-left px-4 py-2 text-sm transition-colors ${theme === 'dark' ? 'text-gray-300 hover:bg-cyan-900/40 hover:text-cyan-300' : 'text-gray-700 hover:bg-gray-100'}`}>
                            <ChartBarIcon className="w-5 h-5 mr-3 text-cyan-500" />
                            Analysis
                          </a>
                          <a href="#" onClick={(e) => { e.preventDefault(); navigateTo('userHistory'); }} className={`flex items-center w-full text-left px-4 py-2 text-sm transition-colors ${theme === 'dark' ? 'text-gray-300 hover:bg-cyan-900/40 hover:text-cyan-300' : 'text-gray-700 hover:bg-gray-100'}`}>
                            <HistoryIcon className="w-5 h-5 mr-3 text-cyan-500" />
                            History
                          </a>
                          <div className={`border-t my-1 ${theme === 'dark' ? 'border-cyan-900/50' : 'border-gray-100'}`}></div>
                          
                          {/* Local Export Button */}
                          <button onClick={handleExportData} className={`flex items-center w-full text-left px-4 py-2 text-sm transition-colors ${theme === 'dark' ? 'text-gray-300 hover:bg-cyan-900/40 hover:text-cyan-300' : 'text-gray-700 hover:bg-gray-100'}`}>
                             <DocumentDownloadIcon className="w-5 h-5 mr-3 text-lime-400" />
                             Export Data
                          </button>

                          <input type="file" accept="image/*" ref={profilePicInputRef} onChange={handleProfilePictureChange} className="hidden" />
                          <button onClick={triggerProfilePicChange} className={`flex items-center w-full text-left px-4 py-2 text-sm transition-colors ${theme === 'dark' ? 'text-gray-300 hover:bg-cyan-900/40 hover:text-cyan-300' : 'text-gray-700 hover:bg-gray-100'}`}>
                              <CameraIcon className="w-5 h-5 mr-3 text-cyan-500" />
                              Change Photo
                          </button>
                           <button onClick={(e) => { e.preventDefault(); navigateTo('contact'); }} className={`flex items-center w-full text-left px-4 py-2 text-sm transition-colors ${theme === 'dark' ? 'text-gray-300 hover:bg-cyan-900/40 hover:text-cyan-300' : 'text-gray-700 hover:bg-gray-100'}`}>
                            <ChatBubbleIcon className="w-5 h-5 mr-3 text-cyan-500" />
                            Feedback
                          </button>
                          
                          {/* Theme Toggle Button in Dropdown */}
                          <button onClick={toggleTheme} className={`flex items-center w-full text-left px-4 py-2 text-sm transition-colors ${theme === 'dark' ? 'text-gray-300 hover:bg-cyan-900/40 hover:text-cyan-300' : 'text-gray-700 hover:bg-gray-100'}`}>
                             {theme === 'dark' ? <SunIcon className="w-5 h-5 mr-3 text-yellow-400" /> : <MoonIcon className="w-5 h-5 mr-3 text-fuchsia-500" />}
                             {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                          </button>

                          <div className={`border-t my-1 ${theme === 'dark' ? 'border-cyan-900/50' : 'border-gray-100'}`}></div>
                          <button onClick={handleLogout} className="flex items-center w-full text-left px-4 py-2 text-sm text-rose-500 hover:bg-rose-900/20 transition-colors">
                            Logout
                          </button>
                        </div>
                      )}
                  </div>
                </>
              ) : (
                <div className="flex items-center space-x-3">
                    <button onClick={() => navigateTo('login')} className={`px-4 py-2 text-sm font-medium transition-colors border border-transparent rounded-md ${theme === 'dark' ? 'text-cyan-300 hover:text-cyan-100 hover:border-cyan-500/30' : 'text-cyan-700 hover:text-cyan-900 hover:border-cyan-300'}`}>Log In</button>
                    <button onClick={() => navigateTo('signup')} className="px-4 py-2 text-sm font-medium text-gray-900 bg-cyan-400 rounded-md hover:bg-cyan-300 transition-all shadow-[0_0_10px_rgba(34,211,238,0.5)] hover:shadow-[0_0_15px_rgba(34,211,238,0.8)]">Sign Up</button>
                </div>
              )}
              <button onClick={toggleFullscreen} className={`transition-colors p-2 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-500 border ${theme === 'dark' ? 'text-cyan-300 hover:text-cyan-100 focus:ring-offset-gray-900 border-cyan-500/30' : 'text-gray-600 hover:text-gray-900 focus:ring-offset-white border-gray-300'}`} aria-label="Toggle fullscreen">
                {isFullscreen ? <MinimizeIcon className="w-6 h-6" /> : <FullscreenIcon className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </nav>
      </header>

      <main className={`flex-grow flex flex-col ${theme === 'dark' ? 'bg-gray-950' : 'bg-gray-50'}`}>
        {renderPage()}
      </main>
      
      <footer className={`border-t py-6 px-4 sm:px-6 lg:px-8 relative z-10 ${theme === 'dark' ? 'bg-gray-900 border-cyan-900 text-gray-400' : 'bg-white border-gray-200 text-gray-500'}`}>
        <div className={footerContainerClasses}>
          <p>&copy; {new Date().getFullYear()} Media Forensics & Verification AI . All rights reserved.</p>
          <p className="mt-1">Made by <span className="text-fuchsia-500 drop-shadow-[0_0_5px_rgba(232,121,249,0.8)]">MMEC Students </span></p>
        </div>
      </footer>

      <Modal
        isOpen={isLoginErrorModalOpen}
        onClose={() => setIsLoginErrorModalOpen(false)}
        title="Account Not Found"
        primaryActionText="Sign Up"
        onPrimaryAction={handleModalSignup}
      >
        <p className="text-sm text-gray-300">
          We couldn't find an account with the details you provided. Please check your email and password or sign up to create a new account.
        </p>
      </Modal>
    </div>
  );
}

export default App;
