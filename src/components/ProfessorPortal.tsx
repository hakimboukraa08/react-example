import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, onSnapshot, addDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths } from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Save, X, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ProfessorProfile {
  uid: string;
  department: string;
  subject: string;
  name: string;
}

interface Lesson {
  id: string;
  date: string;
  topic: string;
  professorId: string;
}

export default function ProfessorPortal() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfessorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboarding, setOnboarding] = useState(false);
  const [dept, setDept] = useState('');
  const [subj, setSubj] = useState('');
  
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [lessonTopic, setLessonTopic] = useState('');
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const docRef = doc(db, 'professors', u.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data() as ProfessorProfile);
        } else {
          setOnboarding(true);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user && profile) {
      const q = query(collection(db, 'lessons'), where('professorId', '==', user.uid));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const lessonData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Lesson));
        setLessons(lessonData);
      });
      return () => unsubscribe();
    }
  }, [user, profile]);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const newProfile = {
      uid: user.uid,
      department: dept,
      subject: subj,
      name: user.displayName || 'Professor',
      email: user.email || ''
    };
    await setDoc(doc(db, 'professors', user.uid), newProfile);
    setProfile(newProfile);
    setOnboarding(false);

    // Trigger onboarding confirmation email
    try {
      await fetch('/api/confirm-onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          professorEmail: newProfile.email,
          professorName: newProfile.name,
          subject: newProfile.subject,
          department: newProfile.department
        })
      });
    } catch (err) {
      console.error('[Onboarding] Failed to trigger confirmation email:', err);
    }
  };

  const saveLesson = async () => {
    if (!user || !profile || !selectedDate) return;
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    
    if (editingLessonId) {
      await setDoc(doc(db, 'lessons', editingLessonId), {
        topic: lessonTopic,
        date: dateStr,
        professorId: user.uid,
        department: profile.department,
        subject: profile.subject,
        createdAt: serverTimestamp()
      }, { merge: true });
    } else {
      await addDoc(collection(db, 'lessons'), {
        topic: lessonTopic,
        date: dateStr,
        professorId: user.uid,
        department: profile.department,
        subject: profile.subject,
        createdAt: serverTimestamp()
      });
    }
    
    setSelectedDate(null);
    setLessonTopic('');
    setEditingLessonId(null);
  };

  const deleteLesson = async (id: string) => {
    await deleteDoc(doc(db, 'lessons', id));
    setSelectedDate(null);
    setLessonTopic('');
    setEditingLessonId(null);
  };

  const openLessonModal = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const existing = lessons.find(l => l.date === dateStr);
    setSelectedDate(date);
    if (existing) {
      setLessonTopic(existing.topic);
      setEditingLessonId(existing.id);
    } else {
      setLessonTopic('');
      setEditingLessonId(null);
    }
  };

  if (loading) return <div className="flex justify-center py-20">Loading...</div>;

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="bg-indigo-100 p-4 rounded-full mb-6">
          <GraduationCap className="w-12 h-12 text-indigo-600" />
        </div>
        <h2 className="text-3xl font-bold mb-4">Professor Access</h2>
        <p className="text-slate-600 mb-8 max-w-md">
          Please sign in with your university Google account to manage your lessons and connect with students.
        </p>
        <button
          onClick={handleLogin}
          className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  if (onboarding) {
    return (
      <div className="max-w-md mx-auto bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
        <h2 className="text-2xl font-bold mb-6">Complete Your Profile</h2>
        <form onSubmit={handleOnboarding} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">University Department</label>
            <input
              required
              type="text"
              value={dept}
              onChange={(e) => setDept(e.target.value)}
              placeholder="e.g. Computer Science"
              className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Subject</label>
            <input
              required
              type="text"
              value={subj}
              onChange={(e) => setSubj(e.target.value)}
              placeholder="e.g. Data Structures"
              className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-indigo-600 text-white py-2 rounded-lg font-bold hover:bg-indigo-700 transition-all"
          >
            Start Tracking
          </button>
        </form>
      </div>
    );
  }

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  return (
    <div className="space-y-8">
      {/* Dashboard Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-indigo-600 uppercase tracking-wider mb-1">{profile?.department}</h2>
          <h1 className="text-2xl font-bold text-slate-900">{profile?.subject} Professor</h1>
          <p className="text-slate-500 text-sm">Welcome back, {profile?.name}</p>
        </div>
        <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
          <CalendarIcon className="w-4 h-4 text-slate-400" />
          <span className="text-sm font-medium text-slate-700">{format(new Date(), 'MMMM d, yyyy')}</span>
        </div>
      </div>

      {/* Calendar Interface */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">{format(currentMonth, 'MMMM yyyy')}</h3>
          <div className="flex gap-2">
            <button 
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-2 hover:bg-slate-50 rounded-lg transition-colors border border-slate-100"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-2 hover:bg-slate-50 rounded-lg transition-colors border border-slate-100"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-100">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className="py-3 text-center text-xs font-bold text-slate-400 uppercase tracking-widest">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {/* Padding for start of month */}
          {Array.from({ length: monthStart.getDay() }).map((_, i) => (
            <div key={`pad-${i}`} className="h-32 border-b border-r border-slate-100 bg-slate-50/50" />
          ))}
          
          {days.map(day => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const lesson = lessons.find(l => l.date === dateStr);
            const isToday = isSameDay(day, new Date());

            return (
              <div 
                key={dateStr} 
                onClick={() => openLessonModal(day)}
                className={`h-32 border-b border-r border-slate-100 p-2 cursor-pointer hover:bg-indigo-50/30 transition-colors group relative ${isToday ? 'bg-indigo-50/10' : ''}`}
              >
                <span className={`text-sm font-medium ${isToday ? 'bg-indigo-600 text-white w-6 h-6 flex items-center justify-center rounded-full' : 'text-slate-500'}`}>
                  {format(day, 'd')}
                </span>
                
                {lesson && (
                  <div className="mt-2 p-1.5 bg-indigo-100 text-indigo-700 rounded-md text-[10px] font-bold leading-tight line-clamp-3">
                    {lesson.topic}
                  </div>
                )}

                <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="bg-white p-1 rounded-full shadow-sm border border-slate-200">
                    <Plus className="w-3 h-3 text-indigo-600" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lesson Modal */}
      <AnimatePresence>
        {selectedDate && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-indigo-600 text-white">
                <div>
                  <h4 className="font-bold text-lg">
                    {editingLessonId ? 'Edit Lesson Topic' : 'Add Lesson Topic'}
                  </h4>
                  <p className="text-indigo-100 text-sm">{format(selectedDate, 'EEEE, MMMM d, yyyy')}</p>
                </div>
                <button onClick={() => setSelectedDate(null)} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Lesson Topic</label>
                  <textarea
                    autoFocus
                    value={lessonTopic}
                    onChange={(e) => setLessonTopic(e.target.value)}
                    placeholder="Enter the main topic covered today..."
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none min-h-[120px] resize-none"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={saveLesson}
                    className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    Save Topic
                  </button>
                  {editingLessonId && (
                    <button
                      onClick={() => deleteLesson(editingLessonId)}
                      className="bg-red-50 text-red-600 p-3 rounded-xl hover:bg-red-100 transition-all border border-red-100"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function GraduationCap(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  );
}
