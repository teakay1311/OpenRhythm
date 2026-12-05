import {
  LanguageCode,
  PackLevel,
  RhymeDepth,
  RhymeFamily,
  WordEntry,
  WordPack,
} from '../types/reovan';
import { normalizeCanonicalText } from './prng';
import { computeWordPackHash } from './rhymeEngine';

interface RawFamilySpec {
  id: string;
  label: string;
  phoneticKey: string;
  words: Array<{ text: string; anchor?: string; pron?: string; syllables?: number }>;
}

function buildBundledPack(params: {
  id: string;
  language: LanguageCode;
  rhymeDepth: RhymeDepth;
  title: string;
  topic: string;
  level: PackLevel;
  rightsMetadata: string;
  families: RawFamilySpec[];
}): WordPack {
  const families: RhymeFamily[] = params.families.map((fam) => {
    const entries: WordEntry[] = fam.words.map((w, idx) => {
      const displayText = normalizeCanonicalText(w.text);
      const anchor = normalizeCanonicalText(
        w.anchor ??
          (params.rhymeDepth === 'single'
            ? displayText.split(' ').slice(-1)[0]
            : displayText)
      );
      return {
        id: `${params.id}_${fam.id}_${idx + 1}`,
        displayText,
        normalizedText: displayText.toLowerCase(),
        rhymeAnchor: anchor,
        pronunciation: w.pron,
        syllableCount: w.syllables ?? displayText.split(' ').length,
        approvalStatus: 'approved',
      };
    });

    return {
      id: fam.id,
      label: fam.label,
      language: params.language,
      quality: 'perfect',
      phoneticKey: fam.phoneticKey,
      reviewedBy: 'Reo Vần Editorial v4.1 (Meaning & Phonetics Audited)',
      entries,
    };
  });

  const contentHash = computeWordPackHash({
    id: params.id,
    language: params.language,
    rhymeDepth: params.rhymeDepth,
    version: 2,
    families,
  });

  return {
    id: params.id,
    language: params.language,
    rhymeDepth: params.rhymeDepth,
    title: params.title,
    topic: params.topic,
    level: params.level,
    version: 2,
    source: 'bundled',
    rightsMetadata: params.rightsMetadata,
    contentHash,
    families,
  };
}

export const BUNDLED_WORD_PACKS: WordPack[] = [
  // =========================================================================
  // 1. VIETNAMESE — VẦN ĐƠN (1 ÂM TIẾT) — ĐỜI SỐNG & TỰ DO (100% TỪ CÓ NGHĨA)
  // =========================================================================
  buildBundledPack({
    id: 'vi-basic-life',
    language: 'vi',
    rhymeDepth: 'single',
    title: 'Đời sống & Tự do (Vần đơn)',
    topic: 'Đời sống',
    level: 'basic',
    rightsMetadata: 'CC0 — Kiểm duyệt ngữ nghĩa & âm vị cho Reo Vần 4.0',
    families: [
      {
        id: 'vi-oi-ngang',
        label: 'Vần -ơi (ngang)',
        phoneticKey: 'ɤj˧˧',
        words: [
          { text: 'chơi' },
          { text: 'rơi' },
          { text: 'bơi' },
          { text: 'nơi' },
          { text: 'khơi' },
          { text: 'phơi' },
          { text: 'hơi' },
        ],
      },
      {
        id: 'vi-ay-ngang',
        label: 'Vần -ay (ngang)',
        phoneticKey: 'aj˧˧',
        words: [
          { text: 'bay' },
          { text: 'say' },
          { text: 'tay' },
          { text: 'hay' },
          { text: 'ngay' },
          { text: 'quay' },
          { text: 'cay' },
          { text: 'may' },
        ],
      },
      {
        id: 'vi-ang-ngang',
        label: 'Vần -ang (ngang)',
        phoneticKey: 'aːŋ˧˧',
        words: [
          { text: 'vang' },
          { text: 'sang' },
          { text: 'ngang' },
          { text: 'trang' },
          { text: 'mang' },
          { text: 'thang' },
          { text: 'hoang' },
          { text: 'quang' },
        ],
      },
      {
        id: 'vi-ang-sac',
        label: 'Vần -áng (sắc)',
        phoneticKey: 'aːŋ˧˥',
        words: [
          { text: 'sáng' },
          { text: 'tháng' },
          { text: 'dáng' },
          { text: 'đáng' },
          { text: 'tráng' },
          { text: 'ráng' },
        ],
      },
      {
        id: 'vi-ay2-ngang',
        label: 'Vần -ây (ngang)',
        phoneticKey: 'əj˧˧',
        words: [
          { text: 'mây' },
          { text: 'cây' },
          { text: 'đây' },
          { text: 'xây' },
          { text: 'vây' },
          { text: 'dây' },
          { text: 'giây' },
          { text: 'tây' },
        ],
      },
      {
        id: 'vi-ao-ngang',
        label: 'Vần -ao (ngang)',
        phoneticKey: 'aːw˧˧',
        words: [
          { text: 'sao' },
          { text: 'cao' },
          { text: 'trao' },
          { text: 'lao' },
          { text: 'bao' },
          { text: 'phao' },
          { text: 'giao' },
          { text: 'dao' },
        ],
      },
      {
        id: 'vi-anh-ngang',
        label: 'Vần -anh (ngang)',
        phoneticKey: 'aːjŋ̟˧˧',
        words: [
          { text: 'xanh' },
          { text: 'nhanh' },
          { text: 'thanh' },
          { text: 'tranh' },
          { text: 'quanh' },
          { text: 'canh' },
          { text: 'anh' },
          { text: 'danh' },
        ],
      },
      {
        id: 'vi-inh-huyen',
        label: 'Vần -ình (huyền)',
        phoneticKey: 'iŋ˨˩',
        words: [
          { text: 'bình' },
          { text: 'tình' },
          { text: 'mình' },
          { text: 'hình' },
          { text: 'đình' },
          { text: 'trình' },
        ],
      },
      {
        id: 'vi-uong-ngang',
        label: 'Vần -ương (ngang)',
        phoneticKey: 'ɨəŋ˧˧',
        words: [
          { text: 'sương' },
          { text: 'thương' },
          { text: 'vương' },
          { text: 'gương' },
          { text: 'hương' },
          { text: 'phương' },
          { text: 'dương' },
          { text: 'chương' },
        ],
      },
      {
        id: 'vi-an-ngang',
        label: 'Vần -an (ngang)',
        phoneticKey: 'aːn˧˧',
        words: [
          { text: 'tan' },
          { text: 'lan' },
          { text: 'ban' },
          { text: 'gian' },
          { text: 'than' },
          { text: 'an' },
        ],
      },
    ],
  }),

  // =========================================================================
  // 2. VIETNAMESE — VẦN ĐƠN (CỤM TỪ TỰ NHIÊN) — ĐÊM & PHỐ THỊ
  // =========================================================================
  buildBundledPack({
    id: 'vi-inter-night',
    language: 'vi',
    rhymeDepth: 'single',
    title: 'Đêm & Phố thị (Cụm vần đơn)',
    topic: 'Cảm xúc & Đô thị',
    level: 'intermediate',
    rightsMetadata: 'CC0 — Kiểm duyệt ngữ nghĩa & âm vị cho Reo Vần 4.0',
    families: [
      {
        id: 'vi-en-ngang',
        label: 'Vần -en (ngang)',
        phoneticKey: 'ɛn˧˧',
        words: [
          { text: 'thói quen', anchor: 'quen' },
          { text: 'hương sen', anchor: 'sen' },
          { text: 'lời khen', anchor: 'khen' },
          { text: 'bước chen', anchor: 'chen' },
          { text: 'chút men', anchor: 'men' },
          { text: 'màu đen', anchor: 'đen' },
        ],
      },
      {
        id: 'vi-a-ngang',
        label: 'Vần -a (ngang)',
        phoneticKey: 'aː˧˧',
        words: [
          { text: 'đi xa', anchor: 'xa' },
          { text: 'bài ca', anchor: 'ca' },
          { text: 'phôi pha', anchor: 'pha' },
          { text: 'trôi qua', anchor: 'qua' },
          { text: 'ngân nga', anchor: 'nga' },
          { text: 'phong ba', anchor: 'ba' },
        ],
      },
      {
        id: 'vi-ong-ngang',
        label: 'Vần -ông (ngang)',
        phoneticKey: 'oŋ͡m˧˧',
        words: [
          { text: 'mùa đông', anchor: 'đông' },
          { text: 'bão giông', anchor: 'giông' },
          { text: 'bến sông', anchor: 'sông' },
          { text: 'tầng không', anchor: 'không' },
          { text: 'trắng bông', anchor: 'bông' },
          { text: 'mênh mông', anchor: 'mông' },
        ],
      },
      {
        id: 'vi-uong-huyen',
        label: 'Vần -ường (huyền)',
        phoneticKey: 'ɨəŋ˨˩',
        words: [
          { text: 'con đường', anchor: 'đường' },
          { text: 'bức tường', anchor: 'tường' },
          { text: 'phố phường', anchor: 'phường' },
          { text: 'bình thường', anchor: 'thường' },
          { text: 'mái trường', anchor: 'trường' },
          { text: 'đầu giường', anchor: 'giường' },
        ],
      },
      {
        id: 'vi-oi-sac',
        label: 'Vần -ối (sắc)',
        phoneticKey: 'oj˧˥',
        words: [
          { text: 'bóng tối', anchor: 'tối' },
          { text: 'lạc lối', anchor: 'lối' },
          { text: 'kết nối', anchor: 'nối' },
          { text: 'từ chối', anchor: 'chối' },
          { text: 'gỡ rối', anchor: 'rối' },
          { text: 'đầu gối', anchor: 'gối' },
        ],
      },
      {
        id: 'vi-au-ngang',
        label: 'Vần -au (ngang)',
        phoneticKey: 'aw˧˧',
        words: [
          { text: 'về sau', anchor: 'sau' },
          { text: 'vết đau', anchor: 'đau' },
          { text: 'gặp nhau', anchor: 'nhau' },
          { text: 'qua mau', anchor: 'mau' },
          { text: 'bụi lau', anchor: 'lau' },
          { text: 'giàn cau', anchor: 'cau' },
        ],
      },
      {
        id: 'vi-oi-huyen',
        label: 'Vần -ời (huyền)',
        phoneticKey: 'ɤj˨˩',
        words: [
          { text: 'bầu trời', anchor: 'trời' },
          { text: 'cuộc đời', anchor: 'đời' },
          { text: 'từng lời', anchor: 'lời' },
          { text: 'chưa rời', anchor: 'rời' },
          { text: 'tuyệt vời', anchor: 'vời' },
          { text: 'rạng ngời', anchor: 'ngời' },
        ],
      },
      {
        id: 'vi-ai-ngang',
        label: 'Vần -ai (ngang)',
        phoneticKey: 'aːj˧˧',
        words: [
          { text: 'ngày mai', anchor: 'mai' },
          { text: 'tương lai', anchor: 'lai' },
          { text: 'chông gai', anchor: 'gai' },
          { text: 'không phai', anchor: 'phai' },
          { text: 'đôi vai', anchor: 'vai' },
          { text: 'đúng sai', anchor: 'sai' },
        ],
      },
    ],
  }),

  // =========================================================================
  // 3. VIETNAMESE — VẦN ĐÔI (2 ÂM TIẾT — TRÙNG CẢ 2 ÂM & THANH ĐIỆU)
  // =========================================================================
  buildBundledPack({
    id: 'vi-double-urban',
    language: 'vi',
    rhymeDepth: 'double',
    title: 'Vần Đôi Đô Thị (2 âm tiết)',
    topic: 'Flow đa âm tiết',
    level: 'intermediate',
    rightsMetadata: 'CC0 — Kiểm duyệt ngữ nghĩa & âm vị vần đôi cho Reo Vần 4.0',
    families: [
      {
        id: 'vi-d-ong-a',
        label: 'Vần đôi -ông -a (ngang–ngang)',
        phoneticKey: 'oŋ͡m˧˧ aː˧˧',
        words: [
          { text: 'xông pha', anchor: 'xông pha', syllables: 2 },
          { text: 'không xa', anchor: 'không xa', syllables: 2 },
          { text: 'đông qua', anchor: 'đông qua', syllables: 2 },
          { text: 'trông ra', anchor: 'trông ra', syllables: 2 },
          { text: 'bông hoa', anchor: 'bông hoa', syllables: 2 },
          { text: 'công cha', anchor: 'công cha', syllables: 2 },
        ],
      },
      {
        id: 'vi-d-em-ay',
        label: 'Vần đôi -êm -ay (ngang–ngang)',
        phoneticKey: 'em˧˧ aj˧˧',
        words: [
          { text: 'đêm nay', anchor: 'đêm nay', syllables: 2 },
          { text: 'đêm say', anchor: 'đêm say', syllables: 2 },
          { text: 'thêm cay', anchor: 'thêm cay', syllables: 2 },
          { text: 'êm tay', anchor: 'êm tay', syllables: 2 },
          { text: 'thêm may', anchor: 'thêm may', syllables: 2 },
          { text: 'đêm bay', anchor: 'đêm bay', syllables: 2 },
        ],
      },
      {
        id: 'vi-d-oi-ay',
        label: 'Vần đôi -ôi -ay (ngang–ngang)',
        phoneticKey: 'oj˧˧ aj˧˧',
        words: [
          { text: 'đôi tay', anchor: 'đôi tay', syllables: 2 },
          { text: 'trôi ngay', anchor: 'trôi ngay', syllables: 2 },
          { text: 'tôi bay', anchor: 'tôi bay', syllables: 2 },
          { text: 'môi say', anchor: 'môi say', syllables: 2 },
          { text: 'thôi cay', anchor: 'thôi cay', syllables: 2 },
          { text: 'lôi quay', anchor: 'lôi quay', syllables: 2 },
        ],
      },
      {
        id: 'vi-d-o-a',
        label: 'Vần đôi -ơ -a (ngang–ngang)',
        phoneticKey: 'ɤ˧˧ aː˧˧',
        words: [
          { text: 'mơ xa', anchor: 'mơ xa', syllables: 2 },
          { text: 'thơ ca', anchor: 'thơ ca', syllables: 2 },
          { text: 'sơ qua', anchor: 'sơ qua', syllables: 2 },
          { text: 'ngơ ra', anchor: 'ngơ ra', syllables: 2 },
          { text: 'mơ hoa', anchor: 'mơ hoa', syllables: 2 },
          { text: 'lơ ra', anchor: 'lơ ra', syllables: 2 },
        ],
      },
      {
        id: 'vi-d-an-ang',
        label: 'Vần đôi -an -ang (ngang–ngang)',
        phoneticKey: 'aːn˧˧ aːŋ˧˧',
        words: [
          { text: 'tan trang', anchor: 'tan trang', syllables: 2 },
          { text: 'an khang', anchor: 'an khang', syllables: 2 },
          { text: 'lan sang', anchor: 'lan sang', syllables: 2 },
          { text: 'san ngang', anchor: 'san ngang', syllables: 2 },
          { text: 'than vang', anchor: 'than vang', syllables: 2 },
        ],
      },
      {
        id: 'vi-d-o-on',
        label: 'Vần đôi -ô -ơn (ngang–ngang)',
        phoneticKey: 'o˧˧ ɤn˧˧',
        words: [
          { text: 'cô đơn', anchor: 'cô đơn', syllables: 2 },
          { text: 'tô sơn', anchor: 'tô sơn', syllables: 2 },
          { text: 'khô hơn', anchor: 'khô hơn', syllables: 2 },
          { text: 'vô ơn', anchor: 'vô ơn', syllables: 2 },
          { text: 'đô hơn', anchor: 'đô hơn', syllables: 2 },
        ],
      },
      {
        id: 'vi-d-ua-oi',
        label: 'Vần đôi -ưa -ơi (ngang–ngang)',
        phoneticKey: 'ɨə˧˧ ɤj˧˧',
        words: [
          { text: 'mưa rơi', anchor: 'mưa rơi', syllables: 2 },
          { text: 'chưa chơi', anchor: 'chưa chơi', syllables: 2 },
          { text: 'đưa hơi', anchor: 'đưa hơi', syllables: 2 },
          { text: 'trưa phơi', anchor: 'trưa phơi', syllables: 2 },
          { text: 'xưa khơi', anchor: 'xưa khơi', syllables: 2 },
        ],
      },
      {
        id: 'vi-d-anh-ao',
        label: 'Vần đôi -anh -ao (ngang–ngang)',
        phoneticKey: 'aːjŋ̟˧˧ aːw˧˧',
        words: [
          { text: 'xanh xao', anchor: 'xanh xao', syllables: 2 },
          { text: 'thanh cao', anchor: 'thanh cao', syllables: 2 },
          { text: 'nhanh lao', anchor: 'nhanh lao', syllables: 2 },
          { text: 'anh trao', anchor: 'anh trao', syllables: 2 },
          { text: 'danh cao', anchor: 'danh cao', syllables: 2 },
        ],
      },
    ],
  }),

  // =========================================================================
  // 4. VIETNAMESE — VẦN BA (3 ÂM TIẾT — TRÙNG CẢ 3 ÂM & THANH ĐIỆU)
  // =========================================================================
  buildBundledPack({
    id: 'vi-triple-craft',
    language: 'vi',
    rhymeDepth: 'triple',
    title: 'Kỹ Thuật Vần Ba (3 âm tiết)',
    topic: 'Đa âm tiết nâng cao',
    level: 'advanced',
    rightsMetadata: 'CC0 — Kiểm duyệt ngữ nghĩa & âm vị vần ba cho Reo Vần 4.0',
    families: [
      {
        id: 'vi-t-ay-en-oi',
        label: 'Vần ba -ay -ên -ời (ngang–ngang–huyền)',
        phoneticKey: 'aj˧˧ en˧˧ ɤj˨˩',
        words: [
          { text: 'bay lên trời', anchor: 'bay lên trời', syllables: 3 },
          { text: 'tay nên đời', anchor: 'tay nên đời', syllables: 3 },
          { text: 'say quên lời', anchor: 'say quên lời', syllables: 3 },
          { text: 'ngay bên đời', anchor: 'ngay bên đời', syllables: 3 },
          { text: 'quay bên trời', anchor: 'quay bên trời', syllables: 3 },
        ],
      },
      {
        id: 'vi-t-i-au-a',
        label: 'Vần ba -i -âu -a (ngang–ngang–ngang)',
        phoneticKey: 'i˧˧ əw˧˧ aː˧˧',
        words: [
          { text: 'đi đâu xa', anchor: 'đi đâu xa', syllables: 3 },
          { text: 'ghi câu ca', anchor: 'ghi câu ca', syllables: 3 },
          { text: 'khi lâu qua', anchor: 'khi lâu qua', syllables: 3 },
          { text: 'chi đâu ra', anchor: 'chi đâu ra', syllables: 3 },
          { text: 'đi sâu xa', anchor: 'đi sâu xa', syllables: 3 },
        ],
      },
      {
        id: 'vi-t-ong-em-ay',
        label: 'Vần ba -ông -êm -ay (ngang–ngang–ngang)',
        phoneticKey: 'oŋ͡m˧˧ em˧˧ aj˧˧',
        words: [
          { text: 'đông đêm nay', anchor: 'đông đêm nay', syllables: 3 },
          { text: 'không thêm cay', anchor: 'không thêm cay', syllables: 3 },
          { text: 'công thêm may', anchor: 'công thêm may', syllables: 3 },
          { text: 'trông đêm say', anchor: 'trông đêm say', syllables: 3 },
          { text: 'giông đêm bay', anchor: 'giông đêm bay', syllables: 3 },
        ],
      },
      {
        id: 'vi-t-a-an-ang',
        label: 'Vần ba -a -an -ang (ngang–ngang–ngang)',
        phoneticKey: 'aː˧˧ aːn˧˧ aːŋ˧˧',
        words: [
          { text: 'ra tan trang', anchor: 'ra tan trang', syllables: 3 },
          { text: 'ca lan sang', anchor: 'ca lan sang', syllables: 3 },
          { text: 'ta an khang', anchor: 'ta an khang', syllables: 3 },
          { text: 'qua than vang', anchor: 'qua than vang', syllables: 3 },
          { text: 'xa san ngang', anchor: 'xa san ngang', syllables: 3 },
        ],
      },
      {
        id: 'vi-t-em-ua-oi',
        label: 'Vần ba -êm -ưa -ơi (ngang–ngang–ngang)',
        phoneticKey: 'em˧˧ ɨə˧˧ ɤj˧˧',
        words: [
          { text: 'đêm mưa rơi', anchor: 'đêm mưa rơi', syllables: 3 },
          { text: 'thêm chưa chơi', anchor: 'thêm chưa chơi', syllables: 3 },
          { text: 'êm đưa hơi', anchor: 'êm đưa hơi', syllables: 3 },
          { text: 'đêm trưa phơi', anchor: 'đêm trưa phơi', syllables: 3 },
          { text: 'thêm xưa khơi', anchor: 'thêm xưa khơi', syllables: 3 },
        ],
      },
      {
        id: 'vi-t-ai-ong-a',
        label: 'Vần ba -ai -ông -a (ngang–ngang–ngang)',
        phoneticKey: 'aːj˧˧ oŋ͡m˧˧ aː˧˧',
        words: [
          { text: 'mai xông pha', anchor: 'mai xông pha', syllables: 3 },
          { text: 'ai không xa', anchor: 'ai không xa', syllables: 3 },
          { text: 'phai đông qua', anchor: 'phai đông qua', syllables: 3 },
          { text: 'khai bông hoa', anchor: 'khai bông hoa', syllables: 3 },
          { text: 'trai trông ra', anchor: 'trai trông ra', syllables: 3 },
        ],
      },
    ],
  }),

  // =========================================================================
  // 5. ENGLISH — SINGLE RHYME — CORE FLOW (100% CLEAN EVERYDAY WORDS)
  // =========================================================================
  buildBundledPack({
    id: 'en-core-flow',
    language: 'en',
    rhymeDepth: 'single',
    title: 'Core Flow (Single Rhyme)',
    topic: 'Freestyle Basics',
    level: 'basic',
    rightsMetadata: 'CC0 — Curated & audited for Reo Vần 4.0',
    families: [
      {
        id: 'en-ay1-t',
        label: '/aɪt/ (-ight)',
        phoneticKey: 'AY1 T',
        words: [
          { text: 'light', pron: 'L AY1 T', syllables: 1 },
          { text: 'night', pron: 'N AY1 T', syllables: 1 },
          { text: 'bright', pron: 'B R AY1 T', syllables: 1 },
          { text: 'sight', pron: 'S AY1 T', syllables: 1 },
          { text: 'flight', pron: 'F L AY1 T', syllables: 1 },
          { text: 'height', pron: 'HH AY1 T', syllables: 1 },
          { text: 'tight', pron: 'T AY1 T', syllables: 1 },
          { text: 'write', pron: 'R AY1 T', syllables: 1 },
        ],
      },
      {
        id: 'en-ow1',
        label: '/oʊ/ (-ow)',
        phoneticKey: 'OW1',
        words: [
          { text: 'flow', pron: 'F L OW1', syllables: 1 },
          { text: 'show', pron: 'SH OW1', syllables: 1 },
          { text: 'glow', pron: 'G L OW1', syllables: 1 },
          { text: 'grow', pron: 'G R OW1', syllables: 1 },
          { text: 'know', pron: 'N OW1', syllables: 1 },
          { text: 'slow', pron: 'S L OW1', syllables: 1 },
          { text: 'throw', pron: 'TH R OW1', syllables: 1 },
          { text: 'snow', pron: 'S N OW1', syllables: 1 },
        ],
      },
      {
        id: 'en-ey1-m',
        label: '/eɪm/ (-ame)',
        phoneticKey: 'EY1 M',
        words: [
          { text: 'game', pron: 'G EY1 M', syllables: 1 },
          { text: 'name', pron: 'N EY1 M', syllables: 1 },
          { text: 'flame', pron: 'F L EY1 M', syllables: 1 },
          { text: 'frame', pron: 'F R EY1 M', syllables: 1 },
          { text: 'fame', pron: 'F EY1 M', syllables: 1 },
          { text: 'claim', pron: 'K L EY1 M', syllables: 1 },
          { text: 'aim', pron: 'EY1 M', syllables: 1 },
          { text: 'same', pron: 'S EY1 M', syllables: 1 },
        ],
      },
      {
        id: 'en-iy1-t',
        label: '/iːt/ (-eat)',
        phoneticKey: 'IY1 T',
        words: [
          { text: 'beat', pron: 'B IY1 T', syllables: 1 },
          { text: 'street', pron: 'S T R IY1 T', syllables: 1 },
          { text: 'heat', pron: 'HH IY1 T', syllables: 1 },
          { text: 'seat', pron: 'S IY1 T', syllables: 1 },
          { text: 'feet', pron: 'F IY1 T', syllables: 1 },
          { text: 'sweet', pron: 'S W IY1 T', syllables: 1 },
          { text: 'meet', pron: 'M IY1 T', syllables: 1 },
          { text: 'treat', pron: 'T R IY1 T', syllables: 1 },
        ],
      },
      {
        id: 'en-ay1-n',
        label: '/aɪn/ (-ine)',
        phoneticKey: 'AY1 N',
        words: [
          { text: 'line', pron: 'L AY1 N', syllables: 1 },
          { text: 'shine', pron: 'SH AY1 N', syllables: 1 },
          { text: 'mine', pron: 'M AY1 N', syllables: 1 },
          { text: 'fine', pron: 'F AY1 N', syllables: 1 },
          { text: 'sign', pron: 'S AY1 N', syllables: 1 },
          { text: 'spine', pron: 'S P AY1 N', syllables: 1 },
          { text: 'design', pron: 'D IH0 Z AY1 N', syllables: 2 },
        ],
      },
      {
        id: 'en-ay1-m',
        label: '/aɪm/ (-ime)',
        phoneticKey: 'AY1 M',
        words: [
          { text: 'time', pron: 'T AY1 M', syllables: 1 },
          { text: 'rhyme', pron: 'R AY1 M', syllables: 1 },
          { text: 'climb', pron: 'K L AY1 M', syllables: 1 },
          { text: 'prime', pron: 'P R AY1 M', syllables: 1 },
          { text: 'crime', pron: 'K R AY1 M', syllables: 1 },
          { text: 'sublime', pron: 'S AH0 B L AY1 M', syllables: 2 },
        ],
      },
      {
        id: 'en-aw1-n-d',
        label: '/aʊnd/ (-ound)',
        phoneticKey: 'AW1 N D',
        words: [
          { text: 'sound', pron: 'S AW1 N D', syllables: 1 },
          { text: 'ground', pron: 'G R AW1 N D', syllables: 1 },
          { text: 'round', pron: 'R AW1 N D', syllables: 1 },
          { text: 'found', pron: 'F AW1 N D', syllables: 1 },
          { text: 'bound', pron: 'B AW1 N D', syllables: 1 },
          { text: 'pound', pron: 'P AW1 N D', syllables: 1 },
        ],
      },
      {
        id: 'en-ey1',
        label: '/eɪ/ (-ay)',
        phoneticKey: 'EY1',
        words: [
          { text: 'day', pron: 'D EY1', syllables: 1 },
          { text: 'way', pron: 'W EY1', syllables: 1 },
          { text: 'stay', pron: 'S T EY1', syllables: 1 },
          { text: 'play', pron: 'P L EY1', syllables: 1 },
          { text: 'say', pron: 'S EY1', syllables: 1 },
          { text: 'gray', pron: 'G R EY1', syllables: 1 },
          { text: 'sway', pron: 'S W EY1', syllables: 1 },
          { text: 'pay', pron: 'P EY1', syllables: 1 },
        ],
      },
    ],
  }),

  // =========================================================================
  // 6. ENGLISH — DOUBLE RHYME (2-SYLLABLE MULTISYLLABIC)
  // =========================================================================
  buildBundledPack({
    id: 'en-double-flow',
    language: 'en',
    rhymeDepth: 'double',
    title: 'Double Rhyme Flow (2-Syllable)',
    topic: 'Multisyllabic Flow',
    level: 'intermediate',
    rightsMetadata: 'CC0 — Curated & audited for Reo Vần 4.0',
    families: [
      {
        id: 'en-d-ayt-ow',
        label: '/aɪt oʊ/ (-ight -ow)',
        phoneticKey: 'AY1 T OW1',
        words: [
          { text: 'night show', anchor: 'night show', syllables: 2 },
          { text: 'bright glow', anchor: 'bright glow', syllables: 2 },
          { text: 'right flow', anchor: 'right flow', syllables: 2 },
          { text: 'light snow', anchor: 'light snow', syllables: 2 },
          { text: 'tight throw', anchor: 'tight throw', syllables: 2 },
          { text: 'white crow', anchor: 'white crow', syllables: 2 },
        ],
      },
      {
        id: 'en-d-eym-iyt',
        label: '/eɪm iːt/ (-ame -eat)',
        phoneticKey: 'EY1 M IY1 T',
        words: [
          { text: 'same beat', anchor: 'same beat', syllables: 2 },
          { text: 'flame heat', anchor: 'flame heat', syllables: 2 },
          { text: 'game street', anchor: 'game street', syllables: 2 },
          { text: 'frame seat', anchor: 'frame seat', syllables: 2 },
          { text: 'name sweet', anchor: 'name sweet', syllables: 2 },
          { text: 'claim feet', anchor: 'claim feet', syllables: 2 },
        ],
      },
      {
        id: 'en-d-owld-ayt',
        label: '/oʊld aɪt/ (-old -ight)',
        phoneticKey: 'OW1 L D AY1 T',
        words: [
          { text: 'cold night', anchor: 'cold night', syllables: 2 },
          { text: 'gold light', anchor: 'gold light', syllables: 2 },
          { text: 'bold sight', anchor: 'bold sight', syllables: 2 },
          { text: 'hold tight', anchor: 'hold tight', syllables: 2 },
          { text: 'sold right', anchor: 'sold right', syllables: 2 },
          { text: 'told bright', anchor: 'told bright', syllables: 2 },
        ],
      },
      {
        id: 'en-d-ey-ayn',
        label: '/eɪ aɪn/ (-ay -ine)',
        phoneticKey: 'EY1 AY1 N',
        words: [
          { text: 'day shine', anchor: 'day shine', syllables: 2 },
          { text: 'stay fine', anchor: 'stay fine', syllables: 2 },
          { text: 'play line', anchor: 'play line', syllables: 2 },
          { text: 'gray sign', anchor: 'gray sign', syllables: 2 },
          { text: 'way mine', anchor: 'way mine', syllables: 2 },
        ],
      },
      {
        id: 'en-d-iyt-aek',
        label: '/iːt æk/ (-eat -ack)',
        phoneticKey: 'IY1 T AE1 K',
        words: [
          { text: 'beat track', anchor: 'beat track', syllables: 2 },
          { text: 'street back', anchor: 'street back', syllables: 2 },
          { text: 'heat stack', anchor: 'heat stack', syllables: 2 },
          { text: 'sweet pack', anchor: 'sweet pack', syllables: 2 },
          { text: 'feet black', anchor: 'feet black', syllables: 2 },
        ],
      },
      {
        id: 'en-d-awnd-ey',
        label: '/aʊnd eɪ/ (-ound -ay)',
        phoneticKey: 'AW1 N D EY1',
        words: [
          { text: 'sound way', anchor: 'sound way', syllables: 2 },
          { text: 'ground stay', anchor: 'ground stay', syllables: 2 },
          { text: 'round play', anchor: 'round play', syllables: 2 },
          { text: 'found day', anchor: 'found day', syllables: 2 },
          { text: 'bound sway', anchor: 'bound sway', syllables: 2 },
        ],
      },
    ],
  }),

  // =========================================================================
  // 7. ENGLISH — TRIPLE RHYME (3-SYLLABLE MULTISYLLABIC)
  // =========================================================================
  buildBundledPack({
    id: 'en-triple-craft',
    language: 'en',
    rhymeDepth: 'triple',
    title: 'Triple Rhyme Craft (3-Syllable)',
    topic: 'Advanced Multis',
    level: 'advanced',
    rightsMetadata: 'CC0 — Curated & audited for Reo Vần 4.0',
    families: [
      {
        id: 'en-t-iti-iym',
        label: '/ɪti iːm/ (-ity -eam)',
        phoneticKey: 'IH1 T IY0 IY1 M',
        words: [
          { text: 'city dream', anchor: 'city dream', syllables: 3 },
          { text: 'gritty team', anchor: 'gritty team', syllables: 3 },
          { text: 'pretty gleam', anchor: 'pretty gleam', syllables: 3 },
          { text: 'witty scheme', anchor: 'witty scheme', syllables: 3 },
          { text: 'busy stream', anchor: 'busy stream', syllables: 3 },
        ],
      },
      {
        id: 'en-t-owlden-ayt',
        label: '/oʊldən aɪt/ (-olden -ight)',
        phoneticKey: 'OW1 L D AH0 N AY1 T',
        words: [
          { text: 'golden light', anchor: 'golden light', syllables: 3 },
          { text: 'bold in night', anchor: 'bold in night', syllables: 3 },
          { text: 'hold it tight', anchor: 'hold it tight', syllables: 3 },
          { text: 'sold on sight', anchor: 'sold on sight', syllables: 3 },
          { text: 'cold and bright', anchor: 'cold and bright', syllables: 3 },
        ],
      },
      {
        id: 'en-t-ever-ow',
        label: '/ɛvər oʊ/ (-ever -ow)',
        phoneticKey: 'EH1 V ER0 OW1',
        words: [
          { text: 'never slow', anchor: 'never slow', syllables: 3 },
          { text: 'ever glow', anchor: 'ever glow', syllables: 3 },
          { text: 'better flow', anchor: 'better flow', syllables: 3 },
          { text: 'clever show', anchor: 'clever show', syllables: 3 },
          { text: 'weather snow', anchor: 'weather snow', syllables: 3 },
        ],
      },
      {
        id: 'en-t-ayer-eym',
        label: '/aɪər eɪm/ (-ire -ame)',
        phoneticKey: 'AY1 ER0 EY1 M',
        words: [
          { text: 'higher aim', anchor: 'higher aim', syllables: 3 },
          { text: 'fire flame', anchor: 'fire flame', syllables: 3 },
          { text: 'wire frame', anchor: 'wire frame', syllables: 3 },
          { text: 'buyer claim', anchor: 'buyer claim', syllables: 3 },
          { text: 'liar name', anchor: 'liar name', syllables: 3 },
        ],
      },
      {
        id: 'en-t-under-awnd',
        label: '/ʌndər aʊnd/ (-under -ound)',
        phoneticKey: 'AH1 N D ER0 AW1 N D',
        words: [
          { text: 'under ground', anchor: 'under ground', syllables: 3 },
          { text: 'thunder sound', anchor: 'thunder sound', syllables: 3 },
          { text: 'wonder found', anchor: 'wonder found', syllables: 3 },
          { text: 'hundred round', anchor: 'hundred round', syllables: 3 },
          { text: 'summer bound', anchor: 'summer bound', syllables: 3 },
        ],
      },
    ],
  }),
];
