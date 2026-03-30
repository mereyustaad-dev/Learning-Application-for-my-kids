import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, collection, getDocs, addDoc, getDocFromServer } from 'firebase/firestore';
import { UserProfile, Topic } from './types';
import { handleFirestoreError, OperationType } from './lib/firestoreError';
import { motion, AnimatePresence } from 'motion/react';
import { Coins, Trophy, User, LogOut, BookOpen, LayoutDashboard, PlusCircle, Gamepad2 } from 'lucide-react';
import { cn } from './lib/utils';

// Components
import Game from './components/Game';
import Dashboard from './components/Dashboard';
import TopicUpload from './components/TopicUpload';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'game' | 'dashboard' | 'upload'>('game');

  useEffect(() => {
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. ");
        }
      }
    };
    testConnection();
  }, []);

  useEffect(() => {
    const seedTopics = async () => {
      const topicsRef = collection(db, 'topics');
      try {
        const snap = await getDocs(topicsRef);
        if (snap.empty) {
          const initialTopics: Omit<Topic, 'id'>[] = [
            {
              title: "Nature Adventure 🌿",
              words: [
                { word: "Forest", meaning: "A large area covered with trees.", example: "We went for a walk in the deep, green forest.", difficulty: "Easy" },
                { word: "Mountain", meaning: "A very high hill.", example: "The mountain peak was covered in white snow.", difficulty: "Easy" },
                { word: "River", meaning: "A large natural stream of water.", example: "The fish swim fast in the blue river.", difficulty: "Easy" }
              ]
            },
            {
              title: "Space Journey 🚀",
              words: [
                { word: "Astronaut", meaning: "A person who travels in space.", example: "The astronaut wore a big white space suit.", difficulty: "Medium" },
                { word: "Galaxy", meaning: "A huge group of stars and planets.", example: "Our galaxy is called the Milky Way.", difficulty: "Hard" },
                { word: "Planet", meaning: "A large round object that moves around a star.", example: "Earth is the third planet from the sun.", difficulty: "Medium" }
              ]
            }
          ];
          for (const topic of initialTopics) {
            await addDoc(topicsRef, topic);
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'topics');
      }
    };
    seedTopics();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        
        // Real-time listener for user profile
        const unsubUser = onSnapshot(userRef, (docSnap) => {
          if (docSnap.exists()) {
            setUser(docSnap.data() as UserProfile);
          } else {
            // Create initial profile
            const initialProfile: UserProfile = {
              uid: firebaseUser.uid,
              name: firebaseUser.displayName || 'Explorer',
              avatar: firebaseUser.photoURL || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + firebaseUser.uid,
              wallet: 50, // Starting bonus
              level: 'Beginner',
              streak: 1,
              lastLogin: new Date().toISOString(),
              accuracy: 0,
              totalWordsLearned: 0
            };
            setDoc(userRef, initialProfile).catch(err => handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`));
            setUser(initialProfile);
          }
          setLoading(false);
        }, (error) => {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
          setLoading(false);
        });

        return () => unsubUser();
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = () => signOut(auth);

  if (loading) {
    return (
      <div className="min-h-screen bg-orange-50 flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="w-16 h-16 border-4 border-orange-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-orange-50 flex flex-col items-center justify-center p-4">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 text-center"
        >
          <div className="w-24 h-24 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <BookOpen className="w-12 h-12 text-orange-600" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">WordQuest Treasure</h1>
          <p className="text-gray-600 mb-8 text-lg">Embark on a magical journey to master words and earn treasures!</p>
          
          <button
            onClick={handleLogin}
            className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-4 px-8 rounded-2xl shadow-lg transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3 text-xl"
          >
            <User className="w-6 h-6" />
            Start Your Adventure
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-orange-50 font-sans text-gray-900">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-orange-500">
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            </div>
            <div>
              <h2 className="font-bold text-lg leading-tight">{user.name}</h2>
              <span className="text-xs font-semibold text-orange-600 uppercase tracking-wider">{user.level}</span>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <motion.div 
              key={user.wallet}
              initial={{ scale: 1.2, color: '#f59e0b' }}
              animate={{ scale: 1, color: '#111827' }}
              className="flex items-center gap-2 bg-yellow-50 px-4 py-2 rounded-full border border-yellow-200"
            >
              <Coins className="w-6 h-6 text-yellow-500" />
              <span className="font-bold text-xl">${user.wallet}</span>
            </motion.div>

            <button 
              onClick={handleLogout}
              className="p-2 text-gray-400 hover:text-red-500 transition-colors"
              title="Logout"
            >
              <LogOut className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto p-4 pb-32">
        <AnimatePresence mode="wait">
          {view === 'game' && <Game key="game" user={user} />}
          {view === 'dashboard' && <Dashboard key="dashboard" user={user} />}
          {view === 'upload' && <TopicUpload key="upload" user={user} />}
        </AnimatePresence>
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-white/80 backdrop-blur-xl border border-white/20 shadow-2xl rounded-3xl px-6 py-4 flex items-center gap-8 z-50">
        <NavButton 
          active={view === 'game'} 
          onClick={() => setView('game')} 
          icon={<Gamepad2 />} 
          label="Play" 
        />
        <NavButton 
          active={view === 'dashboard'} 
          onClick={() => setView('dashboard')} 
          icon={<LayoutDashboard />} 
          label="Stats" 
        />
        <NavButton 
          active={view === 'upload'} 
          onClick={() => setView('upload')} 
          icon={<PlusCircle />} 
          label="Add" 
        />
      </nav>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 transition-all",
        active ? "text-orange-500 scale-110" : "text-gray-400 hover:text-gray-600"
      )}
    >
      {React.isValidElement(icon) && React.cloneElement(icon as React.ReactElement<{ className?: string }>, { 
        className: cn("w-7 h-7", (icon.props as any).className) 
      })}
      <span className="text-[10px] font-bold uppercase tracking-widest">{label}</span>
    </button>
  );
}
