import React, { useState, useEffect } from 'react';
import { DailyMission, UserProgress, getDailyMissions, getUserProgress } from '../utils/missions';
import { Target, CheckCircle2, Award, Zap, X, Sparkles, Clock, Flame } from 'lucide-react';

interface DailyMissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'en' | 'ar';
  theme: string;
  currentUser: string | null;
}

export const DailyMissionsModal: React.FC<DailyMissionsModalProps> = ({
  isOpen,
  onClose,
  lang,
  theme,
  currentUser,
}) => {
  const [missions, setMissions] = useState<DailyMission[]>([]);
  const [progress, setProgress] = useState<UserProgress | null>(null);

  const isArabic = lang === 'ar';

  const loadData = () => {
    setMissions(getDailyMissions(currentUser));
    setProgress(getUserProgress(currentUser));
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const cardBg =
    theme === 'light'
      ? 'bg-white text-slate-800 border-slate-200'
      : 'bg-slate-900 text-slate-100 border-slate-800';

  const itemBg =
    theme === 'light'
      ? 'bg-slate-50 border-slate-200'
      : 'bg-slate-950/70 border-slate-800';

  const xpPercentage = progress
    ? Math.min(
        100,
        Math.round(
          ((progress.totalXp - progress.prevLevelXp) /
            Math.max(1, progress.nextLevelXp - progress.prevLevelXp)) *
            100
        )
      )
    : 0;

  const completedCount = missions.filter((m) => m.completed).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className={`${cardBg} border rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800/60 mb-6 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-500">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-black flex items-center gap-2">
                <span>{isArabic ? 'المهام والتحديات اليومية' : 'Daily Challenges'}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {completedCount}/3 {isArabic ? 'مكتمل' : 'Done'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {isArabic
                    ? '3 تحديات يومية تتجدد كل 24 ساعة لربح نقاط خبرة XP'
                    : '3 daily challenges reset every 24 hours to earn bonus XP'}
                </span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Level & XP Progress Banner */}
        {progress && (
          <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-yellow-500/10 border border-amber-500/40 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <span className="font-extrabold text-sm text-white">
                  {isArabic ? `المستوى ${progress.level}` : `Level ${progress.level}`}:{' '}
                  <span className="text-amber-400">
                    {isArabic ? progress.levelTitleAr : progress.levelTitleEn}
                  </span>
                </span>
              </div>
              <span className="text-xs font-black text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-lg border border-amber-500/30">
                {progress.totalXp} XP
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-950/60 rounded-full h-3 overflow-hidden border border-slate-800 p-0.5">
              <div
                className="bg-gradient-to-r from-amber-500 to-orange-400 h-full rounded-full transition-all duration-700 shadow-lg shadow-amber-500/30"
                style={{ width: `${Math.max(5, xpPercentage)}%` }}
              ></div>
            </div>

            <div className="flex justify-between text-[11px] text-slate-400 mt-1.5 font-medium">
              <span>{isArabic ? 'التقدم نحو المستوى التالي' : 'Progress to next level'}</span>
              <span>
                {progress.totalXp} / {progress.nextLevelXp} XP ({xpPercentage}%)
              </span>
            </div>
          </div>
        )}

        {/* Missions List */}
        <div className="space-y-3 overflow-y-auto pr-1 flex-1">
          {missions.map((mission) => {
            const isDone = mission.completed;
            const progressRatio = Math.min(
              100,
              Math.round((mission.current / mission.target) * 100)
            );

            return (
              <div
                key={mission.id}
                className={`p-4 rounded-2xl border transition-all ${itemBg} ${
                  isDone
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl shrink-0">{mission.icon}</span>
                    <div>
                      <h4 className="font-bold text-sm text-white flex items-center gap-2">
                        <span>{isArabic ? mission.titleAr : mission.titleEn}</span>
                        {isDone && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-slate-950 shrink-0">
                            {isArabic ? 'مكتملة ✓' : 'COMPLETED ✓'}
                          </span>
                        )}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                        {isArabic ? mission.descAr : mission.descEn}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-end">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-black">
                      <Zap className="w-3.5 h-3.5 fill-amber-400" />
                      +{mission.xpReward} XP
                    </span>
                  </div>
                </div>

                {/* Mission Progress Bar */}
                <div className="mt-3">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400 text-[11px]">
                      {isArabic ? 'التقدم' : 'Progress'}
                    </span>
                    <span className="font-bold text-xs text-amber-400">
                      {mission.current} / {mission.target}
                    </span>
                  </div>
                  <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isDone
                          ? 'bg-emerald-400'
                          : 'bg-gradient-to-r from-amber-500 to-orange-500'
                      }`}
                      style={{ width: `${progressRatio}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-800/60 mt-4 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>{isArabic ? 'تتجدد المهام تلقائياً كل منتصف ليل' : 'Missions reset automatically every midnight'}</span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition"
          >
            {isArabic ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
