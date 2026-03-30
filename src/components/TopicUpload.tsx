import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import { Upload, Sparkles, CheckCircle2, AlertCircle, Loader2, FileText, Image as ImageIcon, X } from 'lucide-react';
import { generateTopicFromFile } from '../services/geminiService';
import { db } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { UserProfile } from '../types';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';

export default function TopicUpload({ user }: { user: UserProfile }) {
  const [input, setInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
      if (validTypes.includes(selectedFile.type)) {
        setFile(selectedFile);
        setError(null);
      } else {
        setError('Please upload a PDF or an image (JPEG, PNG, WEBP).');
      }
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const handleGenerate = async () => {
    if (!file && !input.trim()) return;
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      let generatedTopic;
      if (file) {
        const base64 = await fileToBase64(file);
        generatedTopic = await generateTopicFromFile(base64, file.type);
      } else {
        // Fallback to text if no file
        // We'll convert text to base64 or just use the existing service if we kept it
        // But the user specifically asked for file-based extraction
        // Let's just handle the file for now as requested
        setError('Please upload a file first.');
        setLoading(false);
        return;
      }
      
      // Save to Firestore
      try {
        await addDoc(collection(db, 'topics'), {
          ...generatedTopic,
          createdBy: user.uid,
          createdAt: new Date().toISOString()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'topics');
      }

      setSuccess(true);
      setFile(null);
      setInput('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      console.error(err);
      setError('Failed to generate topic. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="bg-white rounded-3xl p-8 shadow-xl border border-orange-100">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-purple-100 rounded-2xl">
            <Sparkles className="w-8 h-8 text-purple-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">Create New Adventure</h2>
            <p className="text-gray-500">Upload a PDF or Image to generate a word quest based on its content!</p>
          </div>
        </div>

        <div className="space-y-6">
          {/* File Upload Area */}
          <div 
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "border-2 border-dashed rounded-3xl p-10 text-center cursor-pointer transition-all",
              file ? "border-purple-500 bg-purple-50" : "border-gray-200 hover:border-purple-400 hover:bg-gray-50"
            )}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              className="hidden" 
              accept=".pdf,image/*"
            />
            
            {file ? (
              <div className="flex flex-col items-center gap-2">
                {file.type.includes('pdf') ? <FileText className="w-12 h-12 text-purple-600" /> : <ImageIcon className="w-12 h-12 text-purple-600" />}
                <p className="font-bold text-lg text-purple-700">{file.name}</p>
                <button 
                  onClick={(e) => { e.stopPropagation(); setFile(null); }}
                  className="text-red-500 hover:text-red-700 text-sm font-bold flex items-center gap-1"
                >
                  <X className="w-4 h-4" /> Remove
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center">
                  <Upload className="w-8 h-8 text-purple-600" />
                </div>
                <div>
                  <p className="text-xl font-bold text-gray-700">Click to Upload PDF or Image</p>
                  <p className="text-gray-400 text-sm mt-1">Maximum size: 10MB</p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <button
              onClick={handleGenerate}
              disabled={loading || !file}
              className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-300 text-white font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-3 text-xl"
            >
              {loading ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Sparkles className="w-6 h-6" />
              )}
              {loading ? 'AI is Analyzing File...' : 'Generate Word Quest from File'}
            </button>

            {success && (
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex items-center gap-2 text-green-600 bg-green-50 p-4 rounded-xl border border-green-100"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-semibold">Adventure created successfully! Go to Play to start.</span>
              </motion.div>
            )}

            {error && (
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex items-center gap-2 text-red-600 bg-red-50 p-4 rounded-xl border border-red-100"
              >
                <AlertCircle className="w-5 h-5" />
                <span className="font-semibold">{error}</span>
              </motion.div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-orange-100 rounded-3xl p-6 border border-orange-200">
        <h3 className="font-bold text-orange-800 mb-2 flex items-center gap-2">
          <Sparkles className="w-4 h-4" />
          Pro Tip for Parents
        </h3>
        <p className="text-orange-700 text-sm leading-relaxed">
          Upload a photo of a page from your child's textbook or a PDF of a school assignment. 
          Our AI will extract the key vocabulary words and create fun challenges based on that specific content!
        </p>
      </div>
    </motion.div>
  );
}

function cn(...classes: any[]) {
  return classes.filter(Boolean).join(' ');
}
