/**
 * Việt Nam's days off as announced each year by the government (Bộ Nội vụ / Thủ tướng):
 * the Tết break and days swapped or made up around holidays. When a year is listed here the
 * calendar shows exactly this; other years fall back to the rules in countries.ts.
 *
 * Add a year when it is announced (usually in the autumn before), then deploy: phones with the
 * app installed pick the new version up on their own.
 */
import type { SolarDate } from '../../lib/lunar';
import type { Name } from './types';

export interface VnOfficialYear {
  /** first and last day of the Tết break, weekends included */
  tet: [SolarDate, SolarDate];
  /** true when `off` already holds the day given next to 2/9 */
  nationalDay: boolean;
  /** extra days off: made-up days ("nghỉ bù") and swapped working days ("hoán đổi") */
  off: { date: SolarDate; name: Name }[];
  source: string;
}

const d = (day: number, month: number, year: number): SolarDate => ({ day, month, year });
const QK: Name = { vi: 'Nghỉ lễ Quốc khánh', en: 'National Day holiday' };

export const VN_OFFICIAL: Record<number, VnOfficialYear> = {
  2026: {
    // Tết Bính Ngọ: 9 days, 14/2 – 22/2/2026
    tet: [d(14, 2, 2026), d(22, 2, 2026)],
    nationalDay: true,
    off: [
      // Giỗ Tổ 10/3 âm lịch is Sunday 26/4 → made up on Monday 27/4
      {
        date: d(27, 4, 2026),
        name: { vi: 'Nghỉ bù Giỗ Tổ Hùng Vương', en: 'Hung Kings’ Day (observed)' },
      },
      // Quốc khánh: 29/8 – 2/9, Monday 31/8 swapped with Saturday 22/8
      { date: d(31, 8, 2026), name: QK },
      { date: d(1, 9, 2026), name: QK },
    ],
    source: 'Thủ tướng đồng ý phương án nghỉ Tết Bính Ngọ và Quốc khánh 2026 (Bộ Nội vụ)',
  },
  2027: {
    // Tết Đinh Mùi: 7 days, 4/2 – 10/2/2027 (Thông báo 11483/TB-BNV, 09/10/2026)
    tet: [d(4, 2, 2027), d(10, 2, 2027)],
    nationalDay: true,
    off: [
      // 1/5 is a Saturday → made up on Monday 3/5
      {
        date: d(3, 5, 2027),
        name: { vi: 'Nghỉ bù Quốc tế Lao động', en: 'Labour Day (observed)' },
      },
      // Quốc khánh: Thursday 2/9 – Sunday 5/9
      { date: d(3, 9, 2027), name: QK },
    ],
    source: 'Thông báo 11483/TB-BNV ngày 09/10/2026',
  },
};
