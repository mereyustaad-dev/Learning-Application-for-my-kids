import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Gamepad2, 
  BookOpen, 
  PenTool, 
  Zap, 
  ArrowRight, 
  CheckCircle2, 
  XCircle, 
  Coins, 
  Trophy,
  ChevronRight,
  Loader2,
  Sparkles
} from 'lucide-react';
import { db } from '../firebase';
import { collection, getDocs, doc, updateDoc, increment, setDoc, getDoc } from 'firebase/firestore';
import { UserProfile, Topic, Word, Difficulty } from '../types';
import { checkSentence } from '../services/geminiService';
import { cn } from '../lib/utils';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';

type GameMode = 'vocab' | 'sentence' | 'quiz';

export default function Game({ user }: { user: UserProfile }) {
  const [mode, setMode] = useState<GameMode | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [earnings, setEarnings] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'partial', message: string } | null>(null);
  const [sentenceInput, setSentenceInput] = useState('');
  const [checkingSentence, setCheckingSentence] = useState(false);

  useEffect(() => {
    const fetchTopics = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, 'topics'));
        const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Topic));
        setTopics(data);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'topics');
      } finally {
        setLoading(false);
      }
    };
    fetchTopics();
  }, []);

  const handleReward = async (amount: number, isCorrect: boolean, word: string) => {
    const userRef = doc(db, 'users', user.uid);
    const progressRef = doc(db, 'users', user.uid, 'progress', word.replace(/\s+/g, '_'));
    
    try {
      // Update wallet and stats
      await updateDoc(userRef, {
        wallet: increment(amount),
        totalWordsLearned: isCorrect ? increment(1) : increment(0),
        // Simple accuracy update logic
        accuracy: Math.round(((user.accuracy * user.totalWordsLearned + (isCorrect ? 100 : 0)) / (user.totalWordsLearned + 1)))
      });

      // Update word progress
      const progressSnap = await getDoc(progressRef);
      if (progressSnap.exists()) {
        await updateDoc(progressRef, {
          correctCount: isCorrect ? increment(1) : increment(0),
          incorrectCount: isCorrect ? increment(0) : increment(1),
          lastAttempt: new Date().toISOString()
        });
      } else {
        await setDoc(progressRef, {
          userId: user.uid,
          word,
          correctCount: isCorrect ? 1 : 0,
          incorrectCount: isCorrect ? 0 : 1,
          lastAttempt: new Date().toISOString()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }

    setEarnings(prev => prev + amount);
    if (isCorrect) setScore(prev => prev + 1);
  };

  const nextQuestion = () => {
    if (!selectedTopic) return;
    if (currentQuestionIndex + 1 < selectedTopic.words.length) {
      setCurrentQuestionIndex(prev => prev + 1);
      setFeedback(null);
      setSentenceInput('');
    } else {
      setGameOver(true);
    }
  };

  const handleVocabAnswer = async (selectedMeaning: string, correctMeaning: string, word: string) => {
    if (feedback) return;
    const isCorrect = selectedMeaning === correctMeaning;
    setFeedback({
      type: isCorrect ? 'success' : 'error',
      message: isCorrect ? 'Great job! +$2' : `Oops! The correct meaning is: ${correctMeaning}. -$2`
    });
    await handleReward(isCorrect ? 2 : -2, isCorrect, word);
  };

  const handleSentenceSubmit = async (word: string) => {
    if (!sentenceInput.trim() || checkingSentence) return;
    setCheckingSentence(true);
    try {
      const result = await checkSentence(word, sentenceInput);
      let reward = 0;
      let type: 'success' | 'error' | 'partial' = 'error';
      
      if (result.score === 3) { reward = 3; type = 'success'; }
      else if (result.score >= 1) { reward = 1; type = 'partial'; }
      else { reward = -2; type = 'error'; }

      setFeedback({ type, message: `${result.feedback} (${reward > 0 ? '+' : ''}$${reward})` });
      await handleReward(reward, result.score >= 2, word);
    } catch (err) {
      console.error(err);
    } finally {
      setCheckingSentence(false);
    }
  };

  if (loading) return <div className="text-center py-20"><Loader2 className="w-12 h-12 animate-spin mx-auto text-orange-500" /></div>;

  if (!mode) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <ModeCard 
          icon={<BookOpen />} 
          title="Vocabulary Challenge" 
          desc="Match words with their meanings." 
          color="bg-blue-500"
          onClick={() => setMode('vocab')} 
        />
        <ModeCard 
          icon={<PenTool />} 
          title="Sentence Builder" 
          desc="Create sentences using new words." 
          color="bg-purple-500"
          onClick={() => setMode('sentence')} 
        />
        <ModeCard 
          icon={<Zap />} 
          title="Quick Quiz" 
          desc="A timed mix of everything!" 
          color="bg-orange-500"
          onClick={() => setMode('quiz')} 
        />
      </div>
    );
  }

  if (!selectedTopic) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
        <button onClick={() => setMode(null)} className="text-gray-500 font-bold flex items-center gap-2 hover:text-gray-700">
          <ArrowRight className="w-4 h-4 rotate-180" /> Back to Modes
        </button>
        <h2 className="text-3xl font-black">Select an Adventure</h2>
        <div className="grid grid-cols-1 gap-4">
          {topics.map(topic => (
            <button
              key={topic.id}
              onClick={() => setSelectedTopic(topic)}
              className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center justify-between hover:border-orange-500 hover:shadow-md transition-all group"
            >
              <div className="text-left">
                <h3 className="font-bold text-xl">{topic.title}</h3>
                <p className="text-gray-500 text-sm">{topic.words.length} Words • {topic.createdBy === user.uid ? 'Your Topic' : 'Global'}</p>
              </div>
              <ChevronRight className="w-6 h-6 text-gray-300 group-hover:text-orange-500 transition-colors" />
            </button>
          ))}
        </div>
      </motion.div>
    );
  }

  if (gameOver) {
    return (
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-3xl p-12 text-center shadow-2xl border-4 border-orange-100">
        <Trophy className="w-24 h-24 text-yellow-500 mx-auto mb-6" />
        <h2 className="text-4xl font-black mb-2">Adventure Complete!</h2>
        <p className="text-gray-500 text-xl mb-8">You've mastered the words of "{selectedTopic.title}"</p>
        
        <div className="grid grid-cols-2 gap-6 mb-12">
          <div className="bg-orange-50 p-6 rounded-2xl">
            <p className="text-orange-600 font-bold uppercase tracking-widest text-xs mb-1">Total Earned</p>
            <p className="text-3xl font-black flex items-center justify-center gap-2">
              <Coins className="w-6 h-6 text-yellow-500" /> ${earnings}
            </p>
          </div>
          <div className="bg-blue-50 p-6 rounded-2xl">
            <p className="text-blue-600 font-bold uppercase tracking-widest text-xs mb-1">Accuracy</p>
            <p className="text-3xl font-black">{Math.round((score / selectedTopic.words.length) * 100)}%</p>
          </div>
        </div>

        <button
          onClick={() => { setMode(null); setSelectedTopic(null); setGameOver(false); setScore(0); setEarnings(0); setCurrentQuestionIndex(0); }}
          className="bg-orange-500 hover:bg-orange-600 text-white font-bold py-4 px-12 rounded-2xl shadow-lg transition-all text-xl"
        >
          Play Again
        </button>
      </motion.div>
    );
  }

  const currentWord = selectedTopic.words[currentQuestionIndex];

  return (
    <div className="space-y-8">
      {/* Progress Bar */}
      <div className="flex items-center gap-4">
        <div className="flex-1 bg-gray-200 h-3 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${((currentQuestionIndex + 1) / selectedTopic.words.length) * 100}%` }}
            className="h-full bg-orange-500"
          />
        </div>
        <span className="font-bold text-gray-400">{currentQuestionIndex + 1} / {selectedTopic.words.length}</span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestionIndex}
          initial={{ x: 50, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -50, opacity: 0 }}
          className="bg-white rounded-3xl p-8 shadow-xl border border-gray-100"
        >
          <div className="text-center mb-12">
            <span className={cn(
              "px-4 py-1 rounded-full text-xs font-black uppercase tracking-widest mb-4 inline-block",
              currentWord.difficulty === 'Easy' ? 'bg-green-100 text-green-600' :
              currentWord.difficulty === 'Medium' ? 'bg-yellow-100 text-yellow-600' : 'bg-red-100 text-red-600'
            )}>
              {currentWord.difficulty}
            </span>
            <h3 className="text-6xl font-black text-gray-900 mb-4">{currentWord.word}</h3>
            {mode === 'sentence' && (
              <p className="text-gray-500 text-lg italic">"{currentWord.meaning}"</p>
            )}
          </div>

          {mode === 'vocab' && (
            <div className="grid grid-cols-1 gap-4">
              {/* Generate 3 random meanings + 1 correct */}
              {[currentWord.meaning, ...selectedTopic.words.filter(w => w.word !== currentWord.word).slice(0, 3).map(w => w.meaning)]
                .sort(() => Math.random() - 0.5)
                .map((meaning, i) => (
                  <button
                    key={i}
                    onClick={() => handleVocabAnswer(meaning, currentWord.meaning, currentWord.word)}
                    disabled={!!feedback}
                    className={cn(
                      "p-6 rounded-2xl border-2 text-left font-bold text-lg transition-all",
                      feedback ? (
                        meaning === currentWord.meaning ? "border-green-500 bg-green-50 text-green-700" :
                        "border-gray-100 opacity-50"
                      ) : "border-gray-100 hover:border-orange-500 hover:bg-orange-50"
                    )}
                  >
                    {meaning}
                  </button>
                ))}
            </div>
          )}

          {mode === 'sentence' && (
            <div className="space-y-6">
              <textarea
                value={sentenceInput}
                onChange={(e) => setSentenceInput(e.target.value)}
                disabled={!!feedback || checkingSentence}
                placeholder={`Write a sentence using "${currentWord.word}"...`}
                className="w-full h-32 p-6 bg-gray-50 rounded-2xl border-2 border-transparent focus:border-orange-500 focus:bg-white transition-all outline-none text-xl resize-none"
              />
              <button
                onClick={() => handleSentenceSubmit(currentWord.word)}
                disabled={!sentenceInput.trim() || !!feedback || checkingSentence}
                className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-3 text-xl"
              >
                {checkingSentence ? <Loader2 className="w-6 h-6 animate-spin" /> : <Sparkles className="w-6 h-6" />}
                {checkingSentence ? 'Checking...' : 'Check My Sentence'}
              </button>
            </div>
          )}

          {feedback && (
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className={cn(
                "mt-8 p-6 rounded-2xl flex items-center gap-4 border-2",
                feedback.type === 'success' ? "bg-green-50 border-green-200 text-green-800" :
                feedback.type === 'partial' ? "bg-yellow-50 border-yellow-200 text-yellow-800" :
                "bg-red-50 border-red-200 text-red-800"
              )}
            >
              {feedback.type === 'success' ? <CheckCircle2 className="w-8 h-8 shrink-0" /> : 
               feedback.type === 'partial' ? <Sparkles className="w-8 h-8 shrink-0" /> : <XCircle className="w-8 h-8 shrink-0" />}
              <p className="font-bold text-lg">{feedback.message}</p>
              <button 
                onClick={nextQuestion}
                className="ml-auto bg-white/50 hover:bg-white p-3 rounded-xl transition-colors"
              >
                <ArrowRight className="w-6 h-6" />
              </button>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function ModeCard({ icon, title, desc, color, onClick }: { icon: React.ReactNode, title: string, desc: string, color: string, onClick: () => void }) {
  return (
    <motion.button
      whileHover={{ y: -10 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="bg-white p-8 rounded-[2.5rem] shadow-xl border border-gray-100 text-center flex flex-col items-center gap-6 group"
    >
      <div className={cn("w-20 h-20 rounded-3xl flex items-center justify-center text-white shadow-lg transition-transform group-hover:rotate-6", color)}>
        {React.isValidElement(icon) && React.cloneElement(icon as React.ReactElement<{ className?: string }>, { 
          className: cn("w-10 h-10", (icon.props as any).className) 
        })}
      </div>
      <div>
        <h3 className="text-2xl font-black mb-2">{title}</h3>
        <p className="text-gray-500 font-medium leading-relaxed">{desc}</p>
      </div>
    </motion.button>
  );
}
