import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Target, 
  TrendingUp, 
  AlertCircle, 
  CheckCircle2, 
  BookOpen,
  Star,
  Zap
} from 'lucide-react';
import { db } from '../firebase';
import { collection, query, getDocs } from 'firebase/firestore';
import { UserProfile, WordProgress } from '../types';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';

export default function Dashboard({ user }: { user: UserProfile }) {
  const [progress, setProgress] = useState<WordProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const q = query(collection(db, 'users', user.uid, 'progress'));
        const querySnapshot = await getDocs(q);
        const data = querySnapshot.docs.map(doc => doc.data() as WordProgress);
        setProgress(data);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}/progress`);
      } finally {
        setLoading(false);
      }
    };

    fetchProgress();
  }, [user.uid]);

  const stats = [
    { label: 'Words Learned', value: user.totalWordsLearned, icon: BookOpen, color: 'text-blue-500', bg: 'bg-blue-50' },
    { label: 'Accuracy', value: `${user.accuracy}%`, icon: Target, color: 'text-green-500', bg: 'bg-green-50' },
    { label: 'Current Streak', value: `${user.streak} Days`, icon: Zap, color: 'text-orange-500', bg: 'bg-orange-50' },
    { label: 'Level', value: user.level, icon: Trophy, color: 'text-purple-500', bg: 'bg-purple-50' },
  ];

  const weakWords = progress
    .filter(p => p.incorrectCount > p.correctCount)
    .sort((a, b) => b.incorrectCount - a.incorrectCount)
    .slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="space-y-8"
    >
      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 text-center"
          >
            <div className={`w-12 h-12 ${stat.bg} rounded-2xl flex items-center justify-center mx-auto mb-4`}>
              <stat.icon className={`w-6 h-6 ${stat.color}`} />
            </div>
            <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-1">{stat.label}</p>
            <p className="text-2xl font-black text-gray-900">{stat.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Weak Areas */}
      <div className="bg-white rounded-3xl p-8 shadow-xl border border-gray-100">
        <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
          <TrendingUp className="w-6 h-6 text-red-500" />
          Words to Practice
        </h3>
        
        {weakWords.length > 0 ? (
          <div className="space-y-4">
            {weakWords.map((word, i) => (
              <div key={word.word} className="flex items-center justify-between p-4 bg-red-50 rounded-2xl border border-red-100">
                <span className="font-bold text-lg text-red-700">{word.word}</span>
                <div className="flex items-center gap-4 text-sm font-bold">
                  <span className="text-green-600 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> {word.correctCount}
                  </span>
                  <span className="text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" /> {word.incorrectCount}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 text-gray-400">
            <Star className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p className="font-semibold">You're doing great! No weak words yet.</p>
          </div>
        )}
      </div>

      {/* Progress Chart Placeholder */}
      <div className="bg-gradient-to-br from-orange-500 to-pink-500 rounded-3xl p-8 text-white shadow-xl">
        <h3 className="text-2xl font-bold mb-2">Keep it up, {user.name.split(' ')[0]}!</h3>
        <p className="opacity-90 mb-6">You've mastered {user.totalWordsLearned} words this week. Reach 50 to unlock the Space Theme! 🚀</p>
        
        <div className="w-full bg-white/20 h-4 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${Math.min((user.totalWordsLearned / 50) * 100, 100)}%` }}
            className="h-full bg-white shadow-[0_0_20px_rgba(255,255,255,0.5)]"
          />
        </div>
        <div className="mt-2 flex justify-between text-xs font-bold uppercase tracking-widest opacity-80">
          <span>0 Words</span>
          <span>50 Words Goal</span>
        </div>
      </div>
    </motion.div>
  );
}
