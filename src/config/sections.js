// Bo'limlar yagona joyda. 11-sinf qo'shish = shu massivga 1 ta yozuv.
export const SECTIONS = [
  { slug: 'grade-8',  title: '8-sinf geografiya',  short: '8-sinf',            tone: 'teal'  },
  { slug: 'grade-9',  title: '9-sinf geografiya',  short: '9-sinf',            tone: 'blue'  },
  { slug: 'grade-10', title: '10-sinf geografiya', short: '10-sinf',           tone: 'amber' },
  { slug: 'national', title: 'Milliy sertifikat',  short: 'Milliy sertifikat', tone: 'coral' },
];
export const getSection = (slug) => SECTIONS.find((s) => s.slug === slug);
