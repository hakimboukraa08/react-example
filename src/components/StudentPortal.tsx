import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, getDocs } from 'firebase/firestore';
import { format, isSameDay, parseISO } from 'date-fns';
import { Search, BookOpen, Calendar, CheckCircle2, ArrowRight, GraduationCap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Lesson {
  id: string;
  date: string;
  topic: string;
  department: string;
  subject: string;
  createdAt: any;
}

export default function StudentPortal() {
  const [searchDept, setSearchDept] = useState('');
  const [searchSubj, setSearchSubj] = useState('');
  const [isSearching, setIsSearching] = useState(true);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(false);
  const [availableSubjects, setAvailableSubjects] = useState<{dept: string, subj: string}[]>([]);

  useEffect(() => {
    // Fetch all unique department/subject pairs to help student search
    const fetchSubjects = async () => {
      const q = query(collection(db, 'professors'));
      const snapshot = await getDocs(q);
      const subjects = snapshot.docs.map(doc => ({
        dept: doc.data().department,
        subj: doc.data().subject
      }));
      // Unique pairs
      const unique = Array.from(new Set(subjects.map(s => JSON.stringify(s)))).map(s => JSON.parse(s));
      setAvailableSubjects(unique);
    };
    fetchSubjects();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchDept || !searchSubj) return;
    
    setLoading(true);
    const q = query(
      collection(db, 'lessons'),
      where('department', '==', searchDept),
      where('subject', '==', searchSubj),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const lessonData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Lesson));
      setLessons(lessonData);
      setIsSearching(false);
      setLoading(false);

      // Fetch professor's email to notify
      const profQuery = query(
        collection(db, 'professors'),
        where('department', '==', searchDept),
        where('subject', '==', searchSubj)
      );
      const profSnap = await getDocs(profQuery);
      if (!profSnap.empty) {
        const profData = profSnap.docs[0].data();
        // Trigger notification
        try {
          await fetch('/api/notify-professor', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              professorEmail: profData.email,
              professorName: profData.name,
              subject: searchSubj,
              department: searchDept
            })
          });
        } catch (err) {
          console.error('[Notification] Failed to trigger notification:', err);
        }
      }
    });

    return () => unsubscribe();
  };

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const todayLesson = lessons.find(l => l.date === todayStr);
  const pastLessons = lessons.filter(l => l.date !== todayStr).sort((a, b) => b.date.localeCompare(a.date));

  if (isSearching) {
    return (
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="text-center space-y-4">
          <div className="bg-emerald-100 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <BookOpen className="w-8 h-8 text-emerald-600" />
          </div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Find Your Course</h2>
          <p className="text-slate-600 max-w-md mx-auto leading-relaxed">
            Enter your university department and subject to see today's lesson topic and track your progress.
          </p>
        </div>

        <form onSubmit={handleSearch} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider">Department</label>
              <input
                required
                list="depts"
                type="text"
                value={searchDept}
                onChange={(e) => setSearchDept(e.target.value)}
                placeholder="e.g. Computer Science"
                className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
              />
              <datalist id="depts">
                {Array.from(new Set(availableSubjects.map(s => s.dept))).map(d => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider">Subject</label>
              <input
                required
                list="subjs"
                type="text"
                value={searchSubj}
                onChange={(e) => setSearchSubj(e.target.value)}
                placeholder="e.g. Data Structures"
                className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
              />
              <datalist id="subjs">
                {availableSubjects.filter(s => s.dept === searchDept).map(s => (
                  <option key={s.subj} value={s.subj} />
                ))}
              </datalist>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-100 disabled:opacity-50"
          >
            {loading ? 'Searching...' : (
              <>
                <Search className="w-5 h-5" />
                Access Course Portal
              </>
            )}
          </button>
        </form>

        {availableSubjects.length > 0 && (
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest text-center">Available Courses</h4>
            <div className="flex flex-wrap justify-center gap-2">
              {availableSubjects.map((s, i) => (
                <button
                  key={i}
                  onClick={() => { setSearchDept(s.dept); setSearchSubj(s.subj); }}
                  className="px-4 py-2 bg-white border border-slate-200 rounded-full text-sm font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-600 transition-all"
                >
                  {s.subj} ({s.dept})
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Course Header */}
      <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-full -mr-16 -mt-16 opacity-50" />
        <div className="relative z-10">
          <button 
            onClick={() => setIsSearching(true)}
            className="text-emerald-600 text-sm font-bold flex items-center gap-1 mb-2 hover:underline"
          >
            <ArrowRight className="w-4 h-4 rotate-180" />
            Change Course
          </button>
          <h2 className="text-sm font-bold text-emerald-600 uppercase tracking-wider mb-1">{searchDept}</h2>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">{searchSubj}</h1>
        </div>
        <div className="flex items-center gap-4 relative z-10">
          <div className="bg-emerald-50 px-6 py-3 rounded-2xl border border-emerald-100 text-center">
            <span className="block text-[10px] font-bold text-emerald-400 uppercase tracking-widest mb-1">Lessons Completed</span>
            <span className="text-2xl font-black text-emerald-600">{lessons.length}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Today's Topic */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-emerald-600 px-6 py-4 flex items-center justify-between">
              <h3 className="text-white font-bold flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Topic of the Day
              </h3>
              <span className="text-emerald-100 text-sm font-medium">{format(new Date(), 'EEEE, MMM d')}</span>
            </div>
            <div className="p-8 min-h-[200px] flex flex-col items-center justify-center text-center">
              {todayLesson ? (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4"
                >
                  <h4 className="text-3xl font-bold text-slate-900 leading-tight">
                    {todayLesson.topic}
                  </h4>
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-full text-sm font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    Live Update from Professor
                  </div>
                </motion.div>
              ) : (
                <div className="text-slate-400 space-y-2">
                  <p className="text-lg font-medium italic">No topic posted for today yet.</p>
                  <p className="text-sm">Check back later or review past lessons below.</p>
                </div>
              )}
            </div>
          </div>

          {/* Progress Timeline */}
          <div className="space-y-4">
            <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2 px-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              Learning Progress
            </h3>
            <div className="space-y-4">
              {pastLessons.length > 0 ? (
                pastLessons.map((lesson, index) => (
                  <motion.div 
                    key={lesson.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex gap-6 items-start group hover:border-emerald-200 transition-all"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
                        <span className="text-xs font-bold">{format(parseISO(lesson.date), 'MMM')}</span>
                      </div>
                      <div className="text-xl font-black text-slate-900">{format(parseISO(lesson.date), 'd')}</div>
                    </div>
                    <div className="flex-grow pt-1">
                      <h4 className="text-lg font-bold text-slate-800 mb-1 group-hover:text-slate-900 transition-colors">{lesson.topic}</h4>
                      <p className="text-slate-400 text-xs font-medium uppercase tracking-widest">Completed</p>
                    </div>
                    <div className="pt-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-200 group-hover:text-emerald-500 transition-colors" />
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-12 text-center text-slate-400">
                  No previous lessons found for this subject.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar / Stats */}
        <div className="space-y-6">
          <div className="bg-indigo-900 text-white p-8 rounded-3xl relative overflow-hidden shadow-xl shadow-indigo-200">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
            <GraduationCap className="w-10 h-10 text-indigo-300 mb-6" />
            <h3 className="text-2xl font-bold mb-2">Academic Journey</h3>
            <p className="text-indigo-200 text-sm leading-relaxed mb-6">
              Track your daily topics to build a comprehensive study guide for your exams.
            </p>
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-indigo-300">Current Streak</span>
                <span className="font-bold">5 Days</span>
              </div>
              <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                <div className="bg-indigo-400 h-full w-[65%]" />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h4 className="font-bold text-slate-900 mb-4">Study Tips</h4>
            <ul className="space-y-3">
              {[
                "Review today's topic within 24 hours.",
                "Connect new topics to past lessons.",
                "Ask questions if a topic is unclear."
              ].map((tip, i) => (
                <li key={i} className="flex gap-3 text-sm text-slate-600">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
