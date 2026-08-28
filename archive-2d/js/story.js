'use strict';
// ---- cutscene scripts. {B}/{G} replaced with kids' names. Girl speaks English. ----
window.Story = {
  who: {
    narr: { name: 'Kahani', col: '#ffd54f' },
    boy: { name: () => Faces.names.boy, col: '#ff8a65' },
    girl: { name: () => Faces.names.girl, col: '#4dd0e1' },
    guru: { name: 'Guruji', col: '#aed581' },
    boss: { name: 'KAAL', col: '#ce93d8' },
  },

  intro: {
    bg: 'desert',
    cast: [
      { id: 'boy', kind: 'boy', x: .40, pose: 'idle', flip: 1 },
      { id: 'girl', kind: 'girl', x: .30, pose: 'idle', flip: 1 },
    ],
    lines: [
      { who: 'narr', text: 'Ye kahani hai {B} (12) aur {G} (10) ki — do bhai-behen, jinke Mummy-Papa ek raat achanak GAAYAB ho gaye…' },
      { who: 'boy', text: '{G}, main promise karta hu — hum Mummy-Papa ko zaroor dhundh lenge!' },
      { who: 'girl', text: "I'm with you, brother. Wherever they are… WE WILL FIND THEM!" },
      { who: 'narr', text: 'SAAYA SENA unke Mummy-Papa ko utha le gayi hai. Khoj shuru hoti hai REGISTAN se — pehla raasta {B} ko AKELE paar karna hoga…' },
    ],
  },

  p1win: {
    bg: 'desert',
    cast: [{ id: 'boy', kind: 'boy', x: .38, pose: 'win', flip: 1 }],
    lines: [
      { who: 'boy', text: 'BHUJANG haar gaya! 💪' },
      { who: 'narr', text: 'Ret par mile nishaan JUNGLE ki taraf jaate hai… aur wahan koi {B} ka intezaar kar raha hai.' },
    ],
  },

  guru: {
    bg: 'jungle',
    cast: [
      { id: 'boy', kind: 'boy', x: .32, pose: 'idle', flip: 1 },
      { id: 'guru', kind: 'guru', x: .62, pose: 'meditate', flip: -1 },
    ],
    lines: [
      { who: 'guru', text: 'Ruko beta {B}… main tumhara hi intezaar kar raha tha.' },
      { who: 'boy', text: 'Aap kaun hai, Guruji?' },
      { who: 'guru', text: 'Tumhare Mummy-Papa ZINDA hai — aasman ke paar, ek galaxy me kaid. Saaya Sena ka sardar KAAL unhe wahan le gaya hai.' },
      { who: 'guru', text: 'Shakti sharir se nahi, MANN se aati hai. Aankhon ki AGNI tab tez hogi jab mann shant hoga… HAWA tab saath degi jab irada sachcha hoga…' },
      { who: 'guru', text: '…aur tumhari DHAAL tab atoot hogi, jab tum apne se zyada kisi AUR ke liye ladoge.' },
      { who: 'guru', text: 'Lo beta — main tumhari shaktiyon ko JAGATA hu! ✨', fx: 'powerup' },
      { who: 'guru', text: 'Savdhaan! Aage PAANCH Saaya yoddha hai. Jao — VIJAYI BHAVA! 🙏' },
    ],
  },

  p2win: {
    bg: 'jungle',
    cast: [{ id: 'boy', kind: 'boy', x: .38, pose: 'win', flip: 1 }],
    lines: [
      { who: 'boy', text: 'Paanch yoddha dher! Guruji ki baat sach thi…' },
      { who: 'narr', text: 'Ab aakhri manzil — AASMAN! Lekin wahan Saaya Sena ki poori fauj taiyaar hai…' },
    ],
  },

  bossIntro: {
    bg: 'sky',
    cast: [
      { id: 'boy', kind: 'boy', x: .30, pose: 'idle', flip: 1 },
      { id: 'boss', kind: 'boss', x: .68, pose: 'idle', flip: -1 },
    ],
    lines: [
      { who: 'boss', text: 'HAHAHA! Bacche! Mummy-Papa chahiye? Himmat hai to UPAR aasman me aakar mujhse cheen lo!', fx: 'roar' },
      { who: 'boy', text: 'KAAL!! Main aa raha hu — aaj sab khatam hoga!' },
      { who: 'narr', text: 'Kaal oopar udd gaya… {B} ne bhi aasman ki taraf udaan bhari!', fx: 'flyup' },
    ],
  },

  girlEntry: {
    bg: 'skyhigh',
    cast: [
      { id: 'boy', kind: 'boy', x: .26, pose: 'kneel', flip: 1 },
      { id: 'boss', kind: 'boss', x: .72, pose: 'idle', flip: -1 },
      { id: 'girl', kind: 'girl', x: .46, pose: 'handsHips', flip: 1, showAt: 2, drop: true },
    ],
    lines: [
      { who: 'boss', text: 'Bas?! Itni si shakti lekar aaye the Mummy-Papa ko bachane? HAHAHA!', fx: 'roar' },
      { who: 'boy', text: 'Nahi… main haar… nahi maan sakta…' },
      { who: 'girl', text: 'What, brother? Losing to this LOSER? Now watch — I will make him taste REAL power!', fx: 'girlIn' },
      { who: 'boss', text: 'Ek chhoti si ladki?! HAHAHA!' },
      { who: 'girl', text: 'Big mistake, Kaal. NOBODY hurts my brother… and NOBODY keeps our Mom & Dad away from us!' },
    ],
  },

  ending: {
    bg: 'galaxy',
    cast: [
      { id: 'boy', kind: 'boy', x: .30, pose: 'fly', flip: 1, air: .62 },
      { id: 'girl', kind: 'girl', x: .20, pose: 'fly', flip: 1, air: .72 },
    ],
    lines: [
      { who: 'narr', text: 'KAAL ki haar ke saath hi aasman khul gaya… aur door ek jagmagati GALAXY dikhai di ✨' },
      { who: 'girl', text: 'Look, brother! That galaxy… I can FEEL it — Mom and Dad are THERE!' },
      { who: 'boy', text: 'Chalo {G}… Mummy-Papa humara intezaar kar rahe hai!' },
      { who: 'narr', text: 'Aur dono bhai-behen udd chale — apne Mummy-Papa ki khoj me… 💫' },
    ],
  },
};
