export interface GeoQuestion {
  id: string;
  regionEn: string;
  regionAr: string;
  questionEn: string;
  questionAr: string;
  optionsEn: string[];
  optionsAr: string[];
  correctIndex: number;
  factEn: string;
  factAr: string;
}

export const GEO_QUESTIONS: GeoQuestion[] = [
  {
    id: 'geo_morocco_capital',
    regionEn: 'North Africa',
    regionAr: 'شمال إفريقيا',
    questionEn: 'What is the capital city of Morocco?',
    questionAr: 'ما هي عاصمة المملكة المغربية؟',
    optionsEn: ['Casablanca', 'Rabat', 'Marrakech', 'Fez'],
    optionsAr: ['الدار البيضاء', 'الرباط', 'مراكش', 'فاس'],
    correctIndex: 1,
    factEn: 'Rabat sits along the Atlantic Ocean at the mouth of the Bou Regreg river.',
    factAr: 'تقع الرباط على المحيط الأطلسي عند مصب نهر أبي رقراق.',
  },
  {
    id: 'geo_nile_river',
    regionEn: 'Africa',
    regionAr: 'إفريقيا',
    questionEn: 'Which river flows northward through Sudan and Egypt into the Mediterranean Sea?',
    questionAr: 'أي نهر يجري شمالاً عبر السودان ومصر ليصب في البحر الأبيض المتوسط؟',
    optionsEn: ['Congo River', 'Niger River', 'Nile River', 'Zambezi River'],
    optionsAr: ['نهر الكونغو', 'نهر النيجر', 'نهر النيل', 'نهر زمبيزي'],
    correctIndex: 2,
    factEn: 'Stretching roughly 6,650 km, the Nile is one of Earth’s longest river systems.',
    factAr: 'يمتد نهر النيل لنحو 6,650 كم وهو من أطول أنهار العالم.',
  },
  {
    id: 'geo_japan_capital',
    regionEn: 'East Asia',
    regionAr: 'شرق آسيا',
    questionEn: 'Tokyo, the world’s most populous metropolitan area, is located on which island?',
    questionAr: 'في أي جزيرة يابانية تقع العاصمة طوكيو؟',
    optionsEn: ['Hokkaido', 'Kyushu', 'Honshu', 'Shikoku'],
    optionsAr: ['هوكايدو', 'كيوشو', 'هونشو', 'شيكوكو'],
    correctIndex: 2,
    factEn: 'Honshu is Japan’s largest and most populous main island.',
    factAr: 'هونشو هي أكبر جزر اليابان وأكثرها سكاناً.',
  },
  {
    id: 'geo_andes',
    regionEn: 'South America',
    regionAr: 'أمريكا الجنوبية',
    questionEn: 'Which mountain range forms the longest continental mountain chain in the world?',
    questionAr: 'ما هي أطول سلسلة جبال قارية في العالم؟',
    optionsEn: ['Atlas Mountains', 'The Rockies', 'The Andes', 'The Himalayas'],
    optionsAr: ['جبال الأطلس', 'جبال الروكي', 'جبال الأنديز', 'جبال الهيمالايا'],
    correctIndex: 2,
    factEn: 'The Andes stretch over 7,000 km along the western coast of South America.',
    factAr: 'تمتد جبال الأنديز لأكثر من 7,000 كم على الساحل الغربي لأمريكا الجنوبية.',
  },
  {
    id: 'geo_toubkal',
    regionEn: 'Maghreb',
    regionAr: 'المغرب العربي',
    questionEn: 'Jebel Toubkal, the highest peak in North Africa (4,167 m), is part of which range?',
    questionAr: 'جبل توبقال، أعلى قمة في شمال إفريقيا (4,167 م)، ينتمي لأي سلسلة جبلية؟',
    optionsEn: ['High Atlas', 'Rif Mountains', 'Drakensberg', 'Sinai Mountains'],
    optionsAr: ['الأطلس الكبير', 'جبال الريف', 'دراكنزبرغ', 'جبال سيناء'],
    correctIndex: 0,
    factEn: 'Jebel Toubkal rises south of Marrakech in Toubkal National Park.',
    factAr: 'يرتفع جبل توبقال جنوب مراكش داخل المنتزه الوطني لتوبقال.',
  },
  {
    id: 'geo_strait_gibraltar',
    regionEn: 'Mediterranean',
    regionAr: 'البحر المتوسط',
    questionEn: 'Which strait separates Morocco in Africa from Spain in Europe?',
    questionAr: 'أي مضيق يفصل المغرب في إفريقيا عن إسبانيا في أوروبا؟',
    optionsEn: ['Strait of Hormuz', 'Strait of Gibraltar', 'Bosphorus Strait', 'Bering Strait'],
    optionsAr: ['مضيق هرمز', 'مضيق جبل طارق', 'مضيق البوسفور', 'مضيق بيرنغ'],
    correctIndex: 1,
    factEn: 'At its narrowest point, the Strait of Gibraltar is only about 14 km wide.',
    factAr: 'يبلغ عرض مضيق جبل طارق في أضيق نقطة نحو 14 كم فقط.',
  },
  {
    id: 'geo_australia_capital',
    regionEn: 'Oceania',
    regionAr: 'أوقيانوسيا',
    questionEn: 'What is the official capital city of Australia?',
    questionAr: 'ما هي العاصمة الرسمية لأستراليا؟',
    optionsEn: ['Sydney', 'Melbourne', 'Canberra', 'Perth'],
    optionsAr: ['سيدني', 'ملبورن', 'كانبرا', 'بيرث'],
    correctIndex: 2,
    factEn: 'Canberra was specifically planned and built in 1913 as a compromise between Sydney and Melbourne.',
    factAr: 'بُنيت كانبرا عام 1913 كحل وسط بين مدينتي سيدني وملبورن.',
  },
  {
    id: 'geo_jordan_petra',
    regionEn: 'Middle East',
    regionAr: 'الشرق الأوسط',
    questionEn: 'The ancient rose-red rock-cut city of Petra is located in which country?',
    questionAr: 'في أي دولة عربية تقع مدينة البتراء الأثرية المنحوتة في الصخر؟',
    optionsEn: ['Oman', 'Jordan', 'Tunisia', 'Lebanon'],
    optionsAr: ['عُمان', 'الأردن', 'تونس', 'لبنان'],
    correctIndex: 1,
    factEn: 'Petra was the thriving capital of the Nabataean Kingdom centuries BCE.',
    factAr: 'كانت البتراء عاصمة مملكة الأنباط المزدهرة قبل الميلاد بقرون.',
  },
  {
    id: 'geo_canada_coast',
    regionEn: 'North America',
    regionAr: 'أمريكا الشمالية',
    questionEn: 'Which country has the longest total coastline in the world?',
    questionAr: 'أي دولة تمتلك أطول خط ساحلي في العالم؟',
    optionsEn: ['Indonesia', 'Russia', 'Canada', 'Brazil'],
    optionsAr: ['إندونيسيا', 'روسيا', 'كندا', 'البرازيل'],
    correctIndex: 2,
    factEn: 'Including its Arctic islands, Canada’s coastline exceeds 202,000 km.',
    factAr: 'يتجاوز طول سواحل كندا وجزرها القطبية 202,000 كم.',
  },
  {
    id: 'geo_iceland',
    regionEn: 'Europe',
    regionAr: 'أوروبا',
    questionEn: 'Reykjavik is the northernmost capital of a sovereign nation. Which country is it in?',
    questionAr: 'ريكيافيك هي أقصى عاصمة في شمال العالم لدولة ذات سيادة، لأي دولة تتبع؟',
    optionsEn: ['Norway', 'Finland', 'Iceland', 'Greenland'],
    optionsAr: ['النرويج', 'فنلندا', 'آيسلندا', 'جرينلاند'],
    correctIndex: 2,
    factEn: 'Reykjavik relies heavily on geothermal energy for heating and electricity.',
    factAr: 'تعتمد ريكيافيك بشكل كبير على الطاقة الحرارية الأرضية للتدفئة والكهرباء.',
  },
  {
    id: 'geo_brazil_amazon',
    regionEn: 'South America',
    regionAr: 'أمريكا الجنوبية',
    questionEn: 'Which ocean does the Amazon River empty into?',
    questionAr: 'في أي محيط يصب نهر الأمازون؟',
    optionsEn: ['Pacific Ocean', 'Atlantic Ocean', 'Indian Ocean', 'Arctic Ocean'],
    optionsAr: ['المحيط الهادئ', 'المحيط الأطلسي', 'المحيط الهندي', 'المحيط المتجمد الشمالي'],
    correctIndex: 1,
    factEn: 'The Amazon discharges more freshwater than the next seven largest rivers combined.',
    factAr: 'يصب نهر الأمازون في المحيط الأطلسي بكمية مياه تفوق أكبر سبعة أنهار تالية مجتمعة.',
  },
  {
    id: 'geo_oman_capital',
    regionEn: 'Arabian Peninsula',
    regionAr: 'شبه الجزيرة العربية',
    questionEn: 'Muscat is the capital of which coastal country on the Arabian Sea?',
    questionAr: 'مسقط هي عاصمة أي دولة عربية مطلة على بحر العرب؟',
    optionsEn: ['Qatar', 'Bahrain', 'Oman', 'Kuwait'],
    optionsAr: ['قطر', 'البحرين', 'سلطنة عُمان', 'الكويت'],
    correctIndex: 2,
    factEn: 'Muscat is framed by rugged Hajar mountains and historic coastal forts.',
    factAr: 'تُحيط بمسقط جبال الحجر الشاهقة والقلاع الساحلية التاريخية.',
  },
];

export function scoreGeographyAnswer(
  isCorrect: boolean,
  remainingSeconds: number,
  currentStreak: number
): { points: number; nextStreak: number } {
  if (!isCorrect) {
    return { points: 0, nextStreak: 0 };
  }
  const nextStreak = currentStreak + 1;
  const speedBonus = Math.max(0, Math.round(remainingSeconds * 10));
  const streakBonus = Math.min(150, (nextStreak - 1) * 30);
  return {
    points: 100 + speedBonus + streakBonus,
    nextStreak,
  };
}
