import type { ProcedurePhase } from '@/db/schema';

export interface ProcedureSeed {
  phase: ProcedurePhase;
  sortOrder: number;
  title: string;
  office: string;
  url: string | null;
  howTo: string;
}

// 中央大學社團行政流程起始清單。
// 來源：中大社團幹部交接文件與 2026-12 幹部訪談（docs/competition/officer-interviews-2026-12.md）。
// 只寫學校公開的流程與網址；沒人寫過做法的步驟留空，由跑過的幹部補卡點。
export const NCU_PROCEDURES: ProcedureSeed[] = [
  {
    phase: 'start',
    sortOrder: 10,
    title: '課外組期初登記',
    office: '學務處課外活動組',
    url: 'https://club.adm.ncu.edu.tw/',
    howTo: '開學初到課外組社團系統完成期初登記。學校之後要補的資料會用 email 通知社長，記得常看信箱。',
  },
  {
    phase: 'start',
    sortOrder: 20,
    title: '參加社團長大會',
    office: '學務處課外活動組',
    url: 'https://club.adm.ncu.edu.tw/',
    howTo: '期初登記後參加社團長大會。',
  },
  {
    phase: 'start',
    sortOrder: 30,
    title: '申請創意社群與微課程',
    office: '教務處教學發展中心',
    url: 'https://idea.ncu.edu.tw/',
    howTo:
      '每學期申請一次，經費是計畫補助，也是借教發中心場地的前提。需要一次實體審核，要上台報告簡報。微課程要另外找一位教授當導師，課程申請在 https://course.ncu.edu.tw/ 。',
  },
  {
    phase: 'start',
    sortOrder: 40,
    title: '借社課場地',
    office: '教務處教學發展中心',
    url: 'https://sites.google.com/g.ncu.edu.tw/ideancu-space',
    howTo: '活動前照網站說明申請；要先有創意社群才能借。場地被借走時，提早請幹部借系館教室。',
  },
  {
    phase: 'mid',
    sortOrder: 10,
    title: '上傳活動紀錄',
    office: '學務處課外活動組',
    url: 'https://club.adm.ncu.edu.tw/',
    howTo:
      '每辦一次活動就到課外組網站記錄，這是社團評鑑的參考資料。在社團聚建立的活動勾選「納入評鑑」，期末可以在「評鑑」分頁一次匯出。',
  },
  {
    phase: 'mid',
    sortOrder: 20,
    title: '經費報帳核銷',
    office: '',
    url: null,
    howTo: '',
  },
  {
    phase: 'end',
    sortOrder: 10,
    title: '繳交成果與結案',
    office: '教務處教學發展中心',
    url: 'https://idea.ncu.edu.tw/',
    howTo: '學期末繳交創意社群與微課程的成果並申請結案，成果用簡報呈現最好。',
  },
  {
    phase: 'end',
    sortOrder: 20,
    title: '組織延續申請',
    office: '學務處課外活動組',
    url: 'https://club.adm.ncu.edu.tw/',
    howTo: '學期末到課外組社團系統申請組織延續，下學期才能繼續以社團身分運作。',
  },
  {
    phase: 'end',
    sortOrder: 30,
    title: '準備社團評鑑資料',
    office: '學務處課外活動組',
    url: null,
    howTo:
      '社團經費依每學年的社團評鑑分配。在社團聚的「評鑑」分頁匯出年度活動成果，再補上課外組要求的資料。',
  },
];
