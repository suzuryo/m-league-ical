export const M_LEAGUE_CONFIG = {
  gamesApiUrl: 'https://m-league.jp/api/mleague/data?kind=games',

  periods: [
    { year: 2026, month: 9 },
    { year: 2026, month: 10 },
    { year: 2026, month: 11 },
    { year: 2026, month: 12 },
    { year: 2027, month: 1 },
    { year: 2027, month: 2 },
    { year: 2027, month: 3 },
    { year: 2027, month: 4 },
    { year: 2027, month: 5 },
  ],

  calendar: {
    name: 'Mリーグ 2026-27 スケジュール',
    timezone: 'Asia/Tokyo',
    eventStartTime: '190000', // 19:00:00
    eventEndTime: '235959', // 23:59:59
    // Fallback URL used as the event location when schedule.url is undefined.
    defaultLocation: 'https://abema.tv/now-on-air/mahjong',
    description: {
      prefix: '対戦チーム:',
      teamBullet: '・',
    },
  },

  // Keep the order used by the previous calendar titles. JSON uses seating order.
  teamDisplayOrder: [
    'EARTH JETS',
    '赤坂ドリブンズ',
    'EX風林火山',
    'KADOKAWAサクラナイツ',
    'KONAMI麻雀格闘倶楽部',
    '渋谷ABEMAS',
    'セガサミーフェニックス',
    'TEAM RAIDEN / 雷電',
    'BEAST X',
    'U-NEXT Pirates',
  ],
} as const
