import type { TreeSnapshot } from '../types/tree';
import { DEFAULT_CONFIG } from './connectionTypes';

const SEED_TIME = 1735600000000;
const SEED_AUTHOR = 'Lineage Starter';
const SEED_COLOR = '#7C5C38';

export function createEmptyTreeSnapshot(): TreeSnapshot {
  return {
    title: 'Bible Family Tree',
    subtitle: 'Begin with GOD to map every person in Scripture together',
    nodes: [],
    unions: [],
    edges: [],
    config: { ...DEFAULT_CONFIG, updatedBy: 'You' },
    activity: [],
  };
}

function makePerson(
  id: string,
  name: string,
  x: number,
  y: number,
  opts: {
    altName?: string;
    title?: string;
    era: string;
    testament: 'old' | 'new' | 'both';
    lifespan?: string;
    scriptureRefs?: string;
    notes?: string;
    accentColor?: string;
    verified?: boolean;
  }
) {
  return {
    id,
    name,
    altName: opts.altName ?? '',
    title: opts.title ?? '',
    era: opts.era,
    testament: opts.testament,
    lifespan: opts.lifespan ?? '',
    scriptureRefs: opts.scriptureRefs ?? '',
    notes: opts.notes ?? '',
    accentColor: opts.accentColor ?? '',
    x,
    y,
    verified: opts.verified ?? true,
    collapsed: false,
    createdBy: SEED_AUTHOR,
    createdByColor: SEED_COLOR,
    updatedBy: SEED_AUTHOR,
    updatedByColor: SEED_COLOR,
    createdAtMs: SEED_TIME,
    updatedAtMs: SEED_TIME,
  };
}

function makeUnion(
  id: string,
  partnerAId: string,
  partnerBId: string,
  connectionTypeId: string,
  scriptureRef: string,
  notes: string
) {
  return {
    id,
    partnerAId,
    partnerBId,
    connectionTypeId,
    scriptureRef,
    notes,
    createdBy: SEED_AUTHOR,
    updatedBy: SEED_AUTHOR,
    createdAtMs: SEED_TIME,
    updatedAtMs: SEED_TIME,
  };
}

function makeChildEdge(
  id: string,
  sourceId: string,
  sourceKind: 'person' | 'union',
  targetId: string,
  connectionTypeId = 'parent-child',
  scriptureRef = '',
  label = ''
) {
  return {
    id,
    sourceId,
    sourceKind,
    sourcePort: 'bottom' as const,
    targetId,
    targetPort: 'top' as const,
    connectionTypeId,
    label,
    scriptureRef,
    createdBy: SEED_AUTHOR,
    createdAtMs: SEED_TIME,
  };
}

export function createBiblicalSeedSnapshot(): TreeSnapshot {
  const nodes = [
    // Generation 0: Creation
    makePerson('adam', 'Adam', 320, 80, {
      altName: 'Ādām (Man / Earth)',
      title: 'First Man',
      era: 'Creation & Antediluvian',
      testament: 'both',
      lifespan: '930 years',
      scriptureRefs: 'Genesis 1:26-27, Genesis 2:7, Genesis 5:5, Luke 3:38',
      notes: 'Formed by God from the dust of the ground and placed in the Garden of Eden.',
      accentColor: '#B45309',
    }),
    makePerson('eve', 'Eve', 600, 80, {
      altName: 'Ḥawwāh (Living)',
      title: 'Mother of All Living',
      era: 'Creation & Antediluvian',
      testament: 'old',
      lifespan: 'Unknown',
      scriptureRefs: 'Genesis 2:21-22, Genesis 3:20, Genesis 4:1-2',
      notes: 'First woman and wife of Adam; mother of Cain, Abel, Seth, and other sons and daughters.',
      accentColor: '#B45309',
    }),

    // Generation 1: Children of Adam & Eve
    makePerson('cain', 'Cain', 190, 236, {
      altName: 'Qayin (Acquired)',
      title: 'Firstborn Son',
      era: 'Creation & Antediluvian',
      testament: 'old',
      scriptureRefs: 'Genesis 4:1-16',
      notes: 'Tiller of the soil and builder of the city of Enoch.',
    }),
    makePerson('abel', 'Abel', 460, 236, {
      altName: 'Hevel (Breath)',
      title: 'Shepherd',
      era: 'Creation & Antediluvian',
      testament: 'both',
      scriptureRefs: 'Genesis 4:2-8, Hebrews 11:4',
      notes: 'Keeper of flocks remembered for offering a faithful sacrifice.',
    }),
    makePerson('seth', 'Seth', 730, 236, {
      altName: 'Šēṯ (Appointed)',
      title: 'Heir of Promise',
      era: 'Creation & Antediluvian',
      testament: 'both',
      lifespan: '912 years',
      scriptureRefs: 'Genesis 4:25-26, Genesis 5:3-8, Luke 3:38',
      notes: 'Appointed in place of Abel; ancestor of Noah and the line of promise.',
      accentColor: '#9333EA',
    }),

    // Generation 2: Enoch to Noah
    makePerson('enoch', 'Enoch', 730, 390, {
      altName: 'Ḥănōḵ (Dedicated)',
      title: 'Walked with God',
      era: 'Creation & Antediluvian',
      testament: 'both',
      lifespan: '365 years on earth',
      scriptureRefs: 'Genesis 5:18-24, Hebrews 11:5, Jude 1:14',
      notes: 'Seventh from Adam; walked faithfully with God and was taken up without seeing death.',
    }),
    makePerson('noah', 'Noah', 320, 545, {
      altName: 'Nōaḥ (Rest / Comfort)',
      title: 'Builder of the Ark',
      era: 'The Flood & Nations',
      testament: 'both',
      lifespan: '950 years',
      scriptureRefs: 'Genesis 5:28-32, Genesis 6:9, Genesis 9:1-17, Hebrews 11:7',
      notes: 'Righteous man who built the ark at God’s command and preserved humanity through the Flood.',
      accentColor: '#2563EB',
    }),
    makePerson('naamah-ark', 'Wife of Noah', 600, 545, {
      altName: 'Unnamed in Genesis (Emzara in tradition)',
      title: 'Mother of Nations',
      era: 'The Flood & Nations',
      testament: 'old',
      scriptureRefs: 'Genesis 6:18, Genesis 7:7, Genesis 8:16',
      notes: 'Entered the ark with Noah and their three sons and daughters-in-law.',
      verified: false,
    }),

    // Generation 3: Sons of Noah
    makePerson('shem', 'Shem', 190, 700, {
      altName: 'Šēm (Name)',
      title: 'Ancestor of Abraham',
      era: 'The Flood & Nations',
      testament: 'both',
      lifespan: '600 years',
      scriptureRefs: 'Genesis 5:32, Genesis 10:21-31, Genesis 11:10-26, Luke 3:36',
      notes: 'Patriarch of the Semitic peoples and link between Noah and Abraham.',
      accentColor: '#9333EA',
    }),
    makePerson('ham', 'Ham', 460, 700, {
      altName: 'Ḥām',
      title: 'Son of Noah',
      era: 'The Flood & Nations',
      testament: 'old',
      scriptureRefs: 'Genesis 10:6-20',
      notes: 'Father of Cush, Egypt (Mizraim), Put, and Canaan.',
    }),
    makePerson('japheth', 'Japheth', 730, 700, {
      altName: 'Yep̄eṯ',
      title: 'Son of Noah',
      era: 'The Flood & Nations',
      testament: 'old',
      scriptureRefs: 'Genesis 10:2-5',
      notes: 'Ancestor of coastal and northern peoples.',
    }),

    // Generation 4: Patriarchs — Abraham with Sarah & Hagar
    makePerson('hagar', 'Hagar', 40, 860, {
      altName: 'Hāḡār (Flight)',
      title: 'Mother of Ishmael',
      era: 'Patriarchs',
      testament: 'old',
      scriptureRefs: 'Genesis 16:1-16, Genesis 21:9-21',
      notes: 'Egyptian servant to Sarah who received God’s promise in the wilderness (El Roi).',
    }),
    makePerson('abraham', 'Abraham', 320, 860, {
      altName: 'Abram (Exalted Father → Father of Many)',
      title: 'Father of Faith',
      era: 'Patriarchs',
      testament: 'both',
      lifespan: '175 years',
      scriptureRefs: 'Genesis 12:1-3, Genesis 17:1-8, Genesis 25:7-8, Matthew 1:1',
      notes: 'Called out of Ur; God made an everlasting covenant with him and his descendants.',
      accentColor: '#9333EA',
    }),
    makePerson('sarah', 'Sarah', 600, 860, {
      altName: 'Sarai (Princess)',
      title: 'Matriarch of Israel',
      era: 'Patriarchs',
      testament: 'both',
      lifespan: '127 years',
      scriptureRefs: 'Genesis 17:15-19, Genesis 21:1-7, Genesis 23:1-2, Hebrews 11:11',
      notes: 'Wife of Abraham; bore Isaac in her old age according to God’s promise.',
      accentColor: '#9E4B68',
    }),

    // Generation 5: Ishmael & Isaac
    makePerson('ishmael', 'Ishmael', 40, 1020, {
      altName: 'Yišmāʿēʾl (God Hears)',
      title: 'Firstborn of Abraham',
      era: 'Patriarchs',
      testament: 'old',
      lifespan: '137 years',
      scriptureRefs: 'Genesis 16:11-16, Genesis 25:12-18',
      notes: 'Father of twelve princes as promised by God.',
    }),
    makePerson('isaac', 'Isaac', 320, 1020, {
      altName: 'Yiṣḥāq (He Laughs)',
      title: 'Son of Promise',
      era: 'Patriarchs',
      testament: 'both',
      lifespan: '180 years',
      scriptureRefs: 'Genesis 21:1-8, Genesis 22:1-19, Genesis 24:67, Matthew 1:2',
      notes: 'Child of promise born to Abraham and Sarah; husband of Rebekah.',
      accentColor: '#9333EA',
    }),
    makePerson('rebekah', 'Rebekah', 600, 1020, {
      altName: 'Riḇqāh',
      title: 'Wife of Isaac',
      era: 'Patriarchs',
      testament: 'both',
      scriptureRefs: 'Genesis 24:15-67, Genesis 25:20-28, Romans 9:10',
      notes: 'Sister of Laban; mother of twins Esau and Jacob.',
    }),

    // Generation 6: Esau & Jacob with Leah and Rachel
    makePerson('esau', 'Esau', 40, 1180, {
      altName: 'ʿĒśāw (Edom)',
      title: 'Father of Edom',
      era: 'Patriarchs',
      testament: 'both',
      scriptureRefs: 'Genesis 25:25-34, Genesis 36:1-9',
      notes: 'Twin brother of Jacob and ancestor of the Edomites.',
    }),
    makePerson('leah', 'Leah', 320, 1180, {
      altName: 'Lēʾāh',
      title: 'Mother of Judah & Levi',
      era: 'Patriarchs',
      testament: 'old',
      scriptureRefs: 'Genesis 29:16-35, Genesis 49:31',
      notes: 'First wife of Jacob; mother of six sons including Judah and Levi, plus Dinah.',
    }),
    makePerson('jacob', 'Jacob', 600, 1180, {
      altName: 'Israel (Wrestles with God)',
      title: 'Father of Twelve Tribes',
      era: 'Patriarchs',
      testament: 'both',
      lifespan: '147 years',
      scriptureRefs: 'Genesis 28:10-22, Genesis 32:22-32, Genesis 49:1-33',
      notes: 'Renamed Israel; his twelve sons became the tribes of Israel.',
      accentColor: '#9333EA',
    }),
    makePerson('rachel', 'Rachel', 880, 1180, {
      altName: 'Rāḥēl (Ewe)',
      title: 'Mother of Joseph & Benjamin',
      era: 'Patriarchs',
      testament: 'both',
      scriptureRefs: 'Genesis 29:18-30, Genesis 30:22-24, Genesis 35:16-20',
      notes: 'Beloved wife of Jacob; mother of Joseph and Benjamin.',
      accentColor: '#9E4B68',
    }),

    // Generation 7: Judah, Joseph, Benjamin
    makePerson('judah', 'Judah', 320, 1340, {
      altName: 'Yəhūḏāh (Praise)',
      title: 'Tribe of Kings',
      era: 'Patriarchs',
      testament: 'both',
      scriptureRefs: 'Genesis 29:35, Genesis 49:8-12, Matthew 1:2-3',
      notes: 'Fourth son of Jacob and Leah; ancestor of David and the Messiah.',
      accentColor: '#9333EA',
    }),
    makePerson('joseph-ot', 'Joseph', 640, 1340, {
      altName: 'Zaphenath-paneah',
      title: 'Governor of Egypt',
      era: 'Patriarchs',
      testament: 'both',
      lifespan: '110 years',
      scriptureRefs: 'Genesis 37:1-36, Genesis 41:37-45, Genesis 50:20-26',
      notes: 'Sold by his brothers, raised to second in command over Egypt, saved his family from famine.',
    }),
    makePerson('benjamin', 'Benjamin', 900, 1340, {
      altName: 'Binyāmīn (Son of Right Hand)',
      title: 'Youngest Son of Jacob',
      era: 'Patriarchs',
      testament: 'old',
      scriptureRefs: 'Genesis 35:16-18, Genesis 43:14-34',
      notes: 'Ancestor of King Saul and the Apostle Paul.',
    }),

    // Generation 8: Boaz & Ruth -> David
    makePerson('boaz', 'Boaz', 180, 1500, {
      altName: 'Bōʿaz',
      title: 'Kinsman-Redeemer',
      era: 'Judges & Ruth',
      testament: 'both',
      scriptureRefs: 'Ruth 2:1-23, Ruth 4:1-22, Matthew 1:5',
      notes: 'Wealthy landowner of Bethlehem who redeemed and married Ruth.',
    }),
    makePerson('ruth', 'Ruth', 460, 1500, {
      altName: 'Rūṯ (Friend / Companion)',
      title: 'Moabite Matriarch',
      era: 'Judges & Ruth',
      testament: 'both',
      scriptureRefs: 'Ruth 1:16-17, Ruth 4:13-17, Matthew 1:5',
      notes: 'Faithful Moabite daughter-in-law of Naomi; great-grandmother of King David.',
      accentColor: '#9E4B68',
    }),
    makePerson('david', 'David', 320, 1660, {
      altName: 'Dāwīḏ (Beloved)',
      title: 'King of Israel',
      era: 'United Kingdom',
      testament: 'both',
      lifespan: '70 years',
      scriptureRefs: '1 Samuel 16:1-13, 2 Samuel 7:1-17, Psalms, Matthew 1:6',
      notes: 'Shepherd, psalmist, and second king of Israel; promised an eternal throne.',
      accentColor: '#9333EA',
    }),
    makePerson('bathsheba', 'Bathsheba', 600, 1660, {
      altName: 'Baṯ-šeḇaʿ',
      title: 'Queen Mother',
      era: 'United Kingdom',
      testament: 'both',
      scriptureRefs: '2 Samuel 11:3, 2 Samuel 12:24, 1 Kings 1:11-31, Matthew 1:6',
      notes: 'Wife of David and mother of King Solomon.',
    }),
    makePerson('solomon', 'Solomon', 460, 1820, {
      altName: 'Jedidiah (Beloved of the Lord)',
      title: 'King & Builder of Temple',
      era: 'United Kingdom',
      testament: 'both',
      scriptureRefs: '1 Kings 3:5-14, 1 Kings 6:1, Proverbs 1:1, Matthew 1:7',
      notes: 'Known for extraordinary wisdom and constructing the First Temple in Jerusalem.',
    }),

    // Generation 9: Gospels
    makePerson('joseph-nt', 'Joseph', 180, 1980, {
      altName: 'Joseph of Nazareth',
      title: 'Carpenter & Legal Father',
      era: 'Gospels',
      testament: 'new',
      scriptureRefs: 'Matthew 1:16-25, Matthew 2:13-23, Luke 2:4',
      notes: 'Righteous carpenter from the house of David who cared for Mary and Jesus.',
    }),
    makePerson('mary', 'Mary', 460, 1980, {
      altName: 'Miriam (Maryam)',
      title: 'Mother of Jesus',
      era: 'Gospels',
      testament: 'new',
      scriptureRefs: 'Luke 1:26-56, Luke 2:1-19, John 19:25-27',
      notes: 'Young woman of Nazareth chosen to bear the Messiah by the Holy Spirit.',
      accentColor: '#9E4B68',
    }),
    makePerson('jesus', 'Jesus', 320, 2140, {
      altName: 'Yeshua (The Lord Saves)',
      title: 'The Messiah',
      era: 'Gospels',
      testament: 'new',
      scriptureRefs: 'Matthew 1:18-25, Luke 2:1-20, John 1:1-14, Revelation 22:16',
      notes: 'Born in Bethlehem of Judea; fulfillment of the Law, the Prophets, and the covenant promise.',
      accentColor: '#9333EA',
    }),
    makePerson('elizabeth', 'Elizabeth', 740, 1980, {
      altName: 'Elisheba',
      title: 'Relative of Mary',
      era: 'Gospels',
      testament: 'new',
      scriptureRefs: 'Luke 1:5-25, Luke 1:39-45',
      notes: 'Wife of Zechariah and mother of John the Baptist.',
    }),
    makePerson('zechariah-nt', 'Zechariah', 1020, 1980, {
      altName: 'Zəḵaryāh (The Lord Remembers)',
      title: 'Priest of Abijah',
      era: 'Gospels',
      testament: 'new',
      scriptureRefs: 'Luke 1:5-23, Luke 1:67-79',
      notes: 'Priest serving in the temple who received the angel Gabriel’s announcement.',
    }),
    makePerson('john-baptist', 'John the Baptist', 880, 2140, {
      altName: 'Yōḥānān',
      title: 'Forerunner of the Messiah',
      era: 'Gospels',
      testament: 'new',
      scriptureRefs: 'Luke 1:57-80, Matthew 3:1-17, John 1:29-34',
      notes: 'Prepared the way of the Lord in the wilderness and baptized Jesus in the Jordan.',
    }),
  ];

  const unions = [
    makeUnion('u-adam-eve', 'adam', 'eve', 'spouse', 'Genesis 2:24', 'First union of humanity.'),
    makeUnion('u-noah-wife', 'noah', 'naamah-ark', 'spouse', 'Genesis 7:7', 'Preserved together in the ark.'),
    makeUnion('u-abraham-sarah', 'abraham', 'sarah', 'spouse', 'Genesis 11:29', 'Covenant couple of promise.'),
    makeUnion('u-abraham-hagar', 'hagar', 'abraham', 'spouse', 'Genesis 16:3', 'Hagar gave birth to Ishmael.'),
    makeUnion('u-isaac-rebekah', 'isaac', 'rebekah', 'spouse', 'Genesis 24:67', 'United after Eliezer’s journey.'),
    makeUnion('u-jacob-leah', 'leah', 'jacob', 'spouse', 'Genesis 29:23', 'First marriage of Jacob.'),
    makeUnion('u-jacob-rachel', 'jacob', 'rachel', 'spouse', 'Genesis 29:28', 'Jacob labored fourteen years for Rachel.'),
    makeUnion('u-boaz-ruth', 'boaz', 'ruth', 'spouse', 'Ruth 4:13', 'Kinsman-redeemer union in Bethlehem.'),
    makeUnion('u-david-bathsheba', 'david', 'bathsheba', 'spouse', '2 Samuel 12:24', 'Parents of King Solomon.'),
    makeUnion('u-joseph-mary', 'joseph-nt', 'mary', 'spouse', 'Matthew 1:24', 'Betrothed and wed in Nazareth.'),
    makeUnion('u-elizabeth-zechariah', 'elizabeth', 'zechariah-nt', 'spouse', 'Luke 1:5-7', 'Righteous priestly couple.'),
  ];

  const edges = [
    // Adam & Eve children
    makeChildEdge('e-ae-cain', 'u-adam-eve', 'union', 'cain', 'parent-child', 'Genesis 4:1'),
    makeChildEdge('e-ae-abel', 'u-adam-eve', 'union', 'abel', 'parent-child', 'Genesis 4:2'),
    makeChildEdge('e-ae-seth', 'u-adam-eve', 'union', 'seth', 'messianic', 'Genesis 4:25'),

    // Seth -> Enoch -> Noah (abbreviated lineage ready to expand!)
    makeChildEdge('e-seth-enoch', 'seth', 'person', 'enoch', 'messianic', 'Genesis 5:6-18', '7th gen'),
    makeChildEdge('e-enoch-noah', 'enoch', 'person', 'noah', 'messianic', 'Genesis 5:21-29', 'Lineage'),

    // Noah's sons
    makeChildEdge('e-noah-shem', 'u-noah-wife', 'union', 'shem', 'messianic', 'Genesis 10:21'),
    makeChildEdge('e-noah-ham', 'u-noah-wife', 'union', 'ham', 'parent-child', 'Genesis 10:6'),
    makeChildEdge('e-noah-japheth', 'u-noah-wife', 'union', 'japheth', 'parent-child', 'Genesis 10:2'),

    // Shem -> Abraham
    makeChildEdge('e-shem-abraham', 'shem', 'person', 'abraham', 'messianic', 'Genesis 11:10-26', '10th gen'),

    // Abraham's sons
    makeChildEdge('e-ah-ishmael', 'u-abraham-hagar', 'union', 'ishmael', 'parent-child', 'Genesis 16:15'),
    makeChildEdge('e-as-isaac', 'u-abraham-sarah', 'union', 'isaac', 'messianic', 'Genesis 21:3'),

    // Isaac's sons
    makeChildEdge('e-ir-esau', 'u-isaac-rebekah', 'union', 'esau', 'parent-child', 'Genesis 25:25'),
    makeChildEdge('e-ir-jacob', 'u-isaac-rebekah', 'union', 'jacob', 'messianic', 'Genesis 25:26'),

    // Jacob's children
    makeChildEdge('e-jl-judah', 'u-jacob-leah', 'union', 'judah', 'messianic', 'Genesis 29:35'),
    makeChildEdge('e-jr-joseph', 'u-jacob-rachel', 'union', 'joseph-ot', 'parent-child', 'Genesis 30:24'),
    makeChildEdge('e-jr-benjamin', 'u-jacob-rachel', 'union', 'benjamin', 'parent-child', 'Genesis 35:18'),

    // Judah -> Boaz -> David -> Solomon -> Joseph -> Jesus
    makeChildEdge('e-judah-boaz', 'judah', 'person', 'boaz', 'messianic', 'Ruth 4:18-21', 'Lineage'),
    makeChildEdge('e-br-david', 'u-boaz-ruth', 'union', 'david', 'messianic', 'Ruth 4:17-22', 'Great-grandson'),
    makeChildEdge('e-db-solomon', 'u-david-bathsheba', 'union', 'solomon', 'messianic', '2 Samuel 12:24'),
    makeChildEdge('e-solomon-joseph', 'solomon', 'person', 'joseph-nt', 'messianic', 'Matthew 1:7-16', 'Royal line'),

    // Mary & Joseph -> Jesus
    makeChildEdge('e-jm-jesus', 'u-joseph-mary', 'union', 'jesus', 'messianic', 'Matthew 1:25'),

    // Mary & Elizabeth kin connection
    {
      id: 'e-mary-elizabeth',
      sourceId: 'mary',
      sourceKind: 'person' as const,
      sourcePort: 'right' as const,
      targetId: 'elizabeth',
      targetPort: 'left' as const,
      connectionTypeId: 'sibling',
      label: 'Relative',
      scriptureRef: 'Luke 1:36',
      createdBy: SEED_AUTHOR,
      createdAtMs: SEED_TIME,
    },

    // Elizabeth & Zechariah -> John the Baptist
    makeChildEdge('e-ez-john', 'u-elizabeth-zechariah', 'union', 'john-baptist', 'parent-child', 'Luke 1:57'),
  ];

  return {
    title: 'Bible Family Tree',
    subtitle: 'From Creation to the Gospels — click any ◇+ to keep mapping together',
    nodes,
    unions,
    edges,
    config: DEFAULT_CONFIG,
    activity: [
      {
        id: 'act-seed-1',
        actorUid: 'seed',
        actorName: SEED_AUTHOR,
        actorColor: SEED_COLOR,
        summary: 'Starter lineage ready: 35 key people from Adam & Eve to Jesus',
        nodeId: 'adam',
        createdAtMs: SEED_TIME,
      },
    ],
  };
}
