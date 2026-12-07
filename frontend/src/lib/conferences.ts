/**
 * Past BIC research conferences.
 *
 * Sources: the conference pages on bostoncollege.edu.np (BNRC-2021, BNRC-2022,
 * BICIC-DSBIGA 2025). Photos are kept on the server in media/conferences/ and
 * served from /api/media/conferences/. Future conferences, with calls for
 * papers and registration, will come from the database instead.
 */

export type Person = {
  name: string;
  role?: string;
  affiliation?: string;
  /** File name in media/conferences/, e.g. "person-sunil-pokharel.webp". */
  photo?: string;
};

export type Session = {
  number: string;
  title: string;
  when: string;
  room: string;
  chair: string;
  moderator: string;
  papers: [author: string, title: string][];
};

export type Conference = {
  slug: string;
  /** e.g. "2nd BIC National Research Conference" */
  edition: string;
  name: string;
  short: string;
  year: number;
  dates: string;
  /** First day, YYYY-MM-DD; used for sorting and the sitemap. */
  start: string;
  venue: string;
  theme: string;
  summary: string[];
  topics?: string[];
  objectives: string[];
  stats: [value: string, label: string][];
  support: string;
  plenaryTitle: string;
  plenary: Person[];
  committees?: { title: string; members: Person[] }[];
  team?: string;
  sessions?: Session[];
  panel?: { title: string; text: string; moderator: string; members: Person[] };
  photos?: string[];
  source: string;
};

export const photoUrl = (file: string) => `/api/media/conferences/${file}`;

const BIC = "Boston International College";

export const CONFERENCES: Conference[] = [
  {
    slug: "bicic-2025",
    edition: "1st BIC International Conference",
    name: "Driving Sustainability: Business, Innovation, and Governance in Action",
    short: "BICIC-DSBIGA 2025",
    year: 2025,
    dates: "28–29 November 2025 (Mangsir 12–13, 2082 B.S.)",
    start: "2025-11-28",
    venue: "Boston International College, Bharatpur, Chitwan, Nepal",
    theme:
      "Driving Sustainability: Business, Innovation, and Governance in Action",
    summary: [
      "The first BIC International Conference brought scholars from Nepal, Italy, Hong Kong, Malaysia and Australia to Bharatpur for two days of keynotes, technical sessions and a panel discussion on sustainable business.",
      "Sixty-five research papers were presented in eight parallel technical sessions covering business, finance, management, information technology and emerging technologies such as artificial intelligence.",
    ],
    objectives: [
      "Advance scholarly dialogue and strengthen the research ecosystem within academic institutions.",
      "Bring together researchers from Nepal and abroad to explore contemporary trends, emerging ideas and diverse disciplines.",
      "Foster intellectual collaboration between academics and practitioners.",
    ],
    stats: [
      ["65", "Research papers presented"],
      ["8", "Technical sessions"],
      ["7", "International keynote speakers"],
      ["116", "Speakers and participants"],
    ],
    support:
      "Funded by Boston International College and the University Grants Commission (UGC), Nepal",
    plenaryTitle: "Keynote speakers",
    plenary: [
      {
        name: "Prof. Dr. Weng Marc Lim",
        affiliation: "Sunway University, Kuala Lumpur, Malaysia",
      },
      {
        name: "Prof. Dr. Atul Kumar Singh",
        affiliation: "Dr. D. Y. Patil Dnyan Prasad University, Pune, India",
      },
      {
        name: "Dr. Shahrin Saaid Bin Shaharuddin",
        affiliation: "University Malaya, Kuala Lumpur, Malaysia",
      },
      {
        name: "Dr. Alberto Lanzavecchia",
        affiliation: "University of Padova, Italy",
      },
      {
        name: "Dr. Roshis Krishna Shrestha",
        affiliation: "The Hong Kong Polytechnic University, Hong Kong",
      },
      {
        name: "Dr. Niraj Dhital",
        affiliation: "University Grants Commission, Nepal",
      },
      {
        name: "Mr. Narayan Prasad Bhandari",
        affiliation: "University Grants Commission, Nepal",
      },
    ],
    committees: [
      {
        title: "Organising committee",
        members: [
          {
            name: "Dr. Ananda Bahadur Chand",
            role: "Conference Chair",
            affiliation: `Chairperson, ${BIC}`,
            photo: "person-ananda-bahadur-chand.webp",
          },
          {
            name: "Dr. Sunil Pokharel",
            role: "Conference Secretary",
            affiliation: `Head, Research Management Cell, ${BIC}`,
            photo: "person-sunil-pokharel.webp",
          },
          {
            name: "Min Prasad Dawadi",
            role: "Conference Co-Chair",
            affiliation: `HoD, Department of Language and Communication, ${BIC}`,
            photo: "person-min-prasad-dawadi.webp",
          },
          {
            name: "Shradhda Bista",
            role: "Conference Co-Secretary",
            affiliation: `Research Officer, ${BIC}`,
            photo: "person-shradhda-bista.webp",
          },
        ],
      },
      {
        title: "Editorial committee",
        members: [
          { name: "Dr. Sudip Wagle" },
          {
            name: "Puspa Raj Adhikari",
            photo: "person-puspa-raj-adhikari.webp",
          },
          {
            name: "Jagdish Timilsina",
            photo: "person-jagadish-timilsina.webp",
          },
          {
            name: "Nabin Kumar Shrestha",
            photo: "person-nabin-kumar-shrestha.webp",
          },
          {
            name: "Shikhar Lamichhane",
            photo: "person-shikhar-lamichhane.webp",
          },
          { name: "Arun Timilsina", photo: "person-arun-timilsina.webp" },
        ],
      },
      {
        title: "Advisory committee",
        members: [
          {
            name: "Prof. Dr. Bed Raj KC",
            affiliation: "Vice Chancellor, Pokhara University",
            photo: "person-bed-raj-kc.webp",
          },
          {
            name: "Prof. Dr. Gyaneshwor Sharma",
            affiliation:
              "Dean, Faculty of Management Studies, Pokhara University",
            photo: "person-gyaneshwor-sharma.webp",
          },
          {
            name: "Prof. Dr. Mahananda Chalise",
            affiliation: "Dean, Faculty of Management, Tribhuvan University",
            photo: "person-mahananda-chalise.webp",
          },
          {
            name: "Prof. Dr. Prakash Chandra Bhattarai",
            affiliation: "Kathmandu University",
            photo: "person-prakash-chandra-bhattarai.webp",
          },
          {
            name: "Dr. Nirajan Devkota",
            affiliation: "Policy Research Institute, Kathmandu",
          },
          {
            name: "Dr. Sujana Adapa",
            affiliation: "University of New England, Australia",
          },
        ],
      },
    ],
    team: "Production team: Manish Kandel (design and layout), Pratik Mahato (IT), Nitesh Kumar Singh, Shankhar Bhusal, Bishnu Bahadur Phuyal, Ushnata Pakhrin, Tanisha Khaniya and Sabnam Sunar.",
    sessions: [
      {
        number: "I",
        title: "Economics, Management and IT",
        when: "Day 1 · 14:00–16:00",
        room: "Conference Hall (BJ-130)",
        chair: "Dr. Nirajan Devkota",
        moderator: "Dr. Sunil Pokharel",
        papers: [
          [
            "Aayush Shrestha",
            "Impact of CSR Initiatives on Customer Perceptions in Banking",
          ],
          [
            "Alka Bista",
            "Impact of Digital Wallets on Spending Habits of Young Consumers",
          ],
          [
            "Anirudra Tiwari",
            "Consumer Rights Awareness and Buying Decisions among Youth",
          ],
          [
            "Anup Muni Bajracharya",
            "Digital Payment Adoption as a Sustainable Solution",
          ],
          [
            "Arun Timilsina",
            "Nonlinear Dynamics of Agriculture Output in Nepal",
          ],
          [
            "Gopal Prasad Dhakal",
            "Forecasting Electricity Consumption in Nepal",
          ],
          ["Kishan Sharma", "Economic Volatility and Remittances in Nepal"],
          [
            "Shobha Kumari Regmi",
            "Determinants of Financial Inclusion in Nepal",
          ],
        ],
      },
      {
        number: "II",
        title: "Management, IT, Finance and Marketing",
        when: "Day 1 · 14:00–16:00",
        room: "Classroom Block M (BM-211)",
        chair: "Dr. Gangaram Biswakarma",
        moderator: "Ms. Prabina Shah",
        papers: [
          [
            "Anil Kumar Panta",
            "Remote Monitoring & Face Recognition Smart Home Using IoT",
          ],
          [
            "Anushka Thapa Magar",
            "Comparative Analysis of Digital Wallets in Bharatpur",
          ],
          [
            "Asmita Kafle",
            "Effect of College Internship on BBA Students’ Capacity Development",
          ],
          ["Bharat KC", "Effectiveness of Online Performance Appraisal at NEA"],
          [
            "Binisha Bhattarai",
            "Social Media & Digital Marketing on Brand Loyalty",
          ],
          [
            "Bishal G.C.",
            "Capital Adequacy & Profitability of Nepalese Commercial Banks",
          ],
          [
            "Nabin Kumar Shrestha",
            "Students’ Ethical Awareness in the Use of AI Tools",
          ],
          ["Niruta Subedi", "Cybersecurity in Banking: A Bibliometric Study"],
        ],
      },
      {
        number: "III",
        title: "Finance, Management and Insurance",
        when: "Day 1 · 14:00–16:00",
        room: "Classroom Block M (BM-212)",
        chair: "Dr. Bharat Singh Thapa",
        moderator: "Mr. Min Prasad Dawadi",
        papers: [
          [
            "Devi Poudel",
            "Customer Satisfaction & Loyalty: Nepal Telecom in Chitwan",
          ],
          ["Dhan Bahadur Lowar", "Bibliometric Analysis of ESG Practices"],
          [
            "Dilli Ram Regmi",
            "Impact of Dividend Announcement on Stock Price in NEPSE",
          ],
          [
            "Indra Raj Subedi",
            "Mobile Wallet Interoperability in Nepal’s Life Insurance Market",
          ],
          [
            "Indu Thapa",
            "Differential Impact of Social Media on Consumer Preferences",
          ],
          ["Jagdish Timilsina", "Purchase Intentions of Electric Vehicles"],
          ["Krishna Thapa", "Building a Sustainable South Asia: SDG Progress"],
          [
            "Purnima Lawaju et al.",
            "Tourists’ Behavioural Intention toward Regenerative Tourism",
          ],
        ],
      },
      {
        number: "IV",
        title: "Finance and Management",
        when: "Day 1 · 14:00–16:00",
        room: "Seminar Hall (BE-118)",
        chair: "Dr. Rabindra Ghimire",
        moderator: "Mr. Puspa Raj Adhikari",
        papers: [
          [
            "Bishnu Prasad Marahatta",
            "Socio-economic Impact of Tourism in Chitwan",
          ],
          [
            "Ishan Gaire & Diwash Amgain",
            "Impact of Elections on Stock Market Returns",
          ],
          [
            "Ishma Lohani",
            "Influence of Customer Reviews on Online Buying Decisions",
          ],
          [
            "Kamana Giri",
            "Peers’ Influence in Career & Personal Decision Making",
          ],
          ["Kesh Bahadur Thapa", "HRM System and Employee Performance"],
          [
            "Nirmal Lamsal & Dr. Dipendra Karki",
            "Emerging Trends in E-Finance",
          ],
          [
            "Prem Bahadur Khati",
            "Compensation Management & Employee Job Satisfaction",
          ],
          ["Rohit Guragain", "Mapping the Dark Side of Social Media"],
        ],
      },
      {
        number: "V",
        title: "Management, Finance, Entrepreneurship and Marketing",
        when: "Day 2 · 09:00–11:00",
        room: "Conference Hall (BJ-130)",
        chair: "Dr. Sudip Wagle",
        moderator: "Mr. Arun Timilsina",
        papers: [
          ["Milan Dura", "Stock Market Knowledge & Investment Behaviour"],
          ["Nabin Nepali", "Brand Image on Buying Behaviour of Two-Wheelers"],
          ["Nikita Timilsina", "Service Quality in Telecommunication Industry"],
          [
            "Nitasha Hamal",
            "Fintech Adoption & Digital Transformation in Chitwan",
          ],
          ["Puspa Raj Adhikari", "Women Entrepreneurship & Support Systems"],
          [
            "Rajendra Singh Saud",
            "Green Economy Practices of Business Organizations",
          ],
          ["Rusha Shrestha", "Shoppers’ Preference Using QR Codes"],
          [
            "Dr. Sunil Pokharel",
            "Financial Literacy & SME Sustainability in Rural Nepal",
          ],
        ],
      },
      {
        number: "VI",
        title: "Management and IT",
        when: "Day 2 · 09:00–11:00",
        room: "Classroom Block M (BM-211)",
        chair: "Dr. Bharat Ram Dhungana",
        moderator: "Mr. Mohan Sapkota",
        papers: [
          [
            "Min Prasad Dawadi et al.",
            "ICT Integration into Business School Classrooms",
          ],
          ["Sadikshya Devkota", "Investment Decisions of Women Investors"],
          [
            "Pradip Aryal & Dr. Dipendra Karki",
            "AI & Machine Learning in Finance: Bibliometric Analysis",
          ],
          [
            "Prashant Laudari",
            "Determinants of Career Choice among BBA Students",
          ],
          [
            "Rashmi Neupane",
            "Career Choice Behaviour of Female Students in Chitwan",
          ],
          [
            "Roshani Bhandari",
            "Customer Satisfaction towards Health Insurance Services",
          ],
          [
            "Sabin Aryal & Sumit Pradhan",
            "Role of Remittances in Household Economy",
          ],
          [
            "Rakshya Bhandari & Dipendra Karki",
            "Cybersecurity Challenges Faced by Fintech Firms",
          ],
        ],
      },
      {
        number: "VII",
        title: "Management, IT and AI",
        when: "Day 2 · 09:00–11:00",
        room: "Classroom Block M (BM-212)",
        chair: "Dr. Dipendra Karki",
        moderator: "Mr. Prem Nath Gaire",
        papers: [
          ["Prabina Shah", "Startup Ecosystem in Nepal: Quadruple Helix Model"],
          [
            "Rabindra Ghimire & Shurendra Ghimire",
            "Awareness & Perception towards ChatGPT in Nepal",
          ],
          [
            "Rachana Pandey & Ramesh Rawat",
            "Impact of Microfinance on Women Empowerment",
          ],
          [
            "Sadhana Adhikari et al.",
            "Digital Financial Literacy & Women’s Decision Making",
          ],
          ["Sagar Lamichhane", "Social Media Advertisement on Gen Z Spending"],
          [
            "Shristy Acharya",
            "Social Media on Brand Awareness of FMCG in Chitwan",
          ],
          [
            "Shuvekshya Ghimire",
            "Customers’ Acceptance of Anti-Money Laundering Practices",
          ],
          ["Hemanta Panthi et al.", "LSTM in Climate Vulnerability Research"],
        ],
      },
      {
        number: "VIII",
        title: "Entrepreneurship, Finance, Management and AI",
        when: "Day 2 · 09:00–11:00",
        room: "BIC Conference Hall",
        chair: "Dr. Nar Bahadur Bista",
        moderator: "Mr. Nabin Kumar Shrestha",
        papers: [
          [
            "Laxmi Prasad Dawadi",
            "Migration & Remittance Inflows: Gandaki Province",
          ],
          [
            "Sapana Bharati & Dr. Dipendra Karki",
            "Behavioural Factors Influencing Investment Decisions",
          ],
          [
            "Shashi Bhusal & Bishnu Prasad Sharma",
            "Forecasting Nepal’s Total Import Using SARIMA",
          ],
          [
            "Sonam Bangshi",
            "Corporate Brand Equity & Customer Choice of Smartphone",
          ],
          [
            "Sugam Bhattarai",
            "Social Media Advertisement on Consumer Buying Behavior",
          ],
          [
            "Sugam Upreti Chhetri",
            "Awareness & Use of AI Tools among Gen-Z Students",
          ],
          [
            "Er. Sujit Kumar Libi",
            "Financial Literacy, Behavioral Biases & Stock Investment",
          ],
          ["Sushila Raut et al.", "Cybersecurity Challenges in E-Finance"],
          [
            "Ujwal Paudel",
            "Influencer Marketing on Purchase Decisions among Gen Z",
          ],
        ],
      },
    ],
    panel: {
      title:
        "Sustainable Business Transformation: Balancing Innovation, Profitability and Social Responsibility",
      text: "Day 2 · 11:00–12:30. Leading academics and practitioners discussed how businesses can balance technological innovation, economic profitability and social obligations.",
      moderator: "Ms. Tanisha Khaniya",
      members: [
        {
          name: "Prof. Dr. Subarna Shakya",
          affiliation: "Director, IT Innovation Center, Tribhuvan University",
        },
        {
          name: "Dr. Shahrin Saaid Bin Shaharuddin",
          affiliation: "University Malaya, Kuala Lumpur, Malaysia",
        },
        {
          name: "Dr. Rabindra Ghimire",
          affiliation: "School of Business, Pokhara University",
        },
        {
          name: "Dr. Dovan Rai",
          affiliation: "Computer & AI Scientist, Body and Data",
        },
        { name: "Mr. Jagdish Timilsina", affiliation: BIC },
      ],
    },
    source: "https://bostoncollege.edu.np/bic-international-conference-2025/",
  },
  {
    slug: "bnrc-2022",
    edition: "2nd BIC National Research Conference",
    name: "Management, Finance & Economy",
    short: "BNRC-2022",
    year: 2022,
    dates: "25–26 November 2022",
    start: "2022-11-25",
    venue: "BIC Conference Hall, Bharatpur, Chitwan",
    theme: "Management, Finance & Economy (BNRC-MFE-2022)",
    summary: [
      "The second BIC National Research Conference was organised by Boston International College with the support of the University Grants Commission (UGC), Nepal, to promote research in management and social sciences, with a focus on management, finance and the economy.",
      "Scholars from many academic backgrounds presented papers on employee turnover, entrepreneurship, motivation, sustainable finance, equity investment, monetary policy, travel and tourism, insurance, climate change, quality assurance, transformation in higher education, operations management and human resource management.",
    ],
    objectives: [
      "Share research and professional experiences relevant to management and social sciences on a single platform.",
      "Discuss reform opportunities, cross-country learning and collaboration.",
    ],
    stats: [
      ["25+", "Papers presented"],
      ["25+", "Technical sessions"],
      ["9", "Plenary sessions"],
      ["2", "Conference days"],
    ],
    support: "Supported by the University Grants Commission (UGC), Nepal",
    plenaryTitle: "Plenary speakers",
    plenary: [
      {
        name: "Prof. Dr. Mahananda Chalise",
        photo: "person-mahananda-chalise.webp",
      },
      { name: "Prof. Dr. Bhoj Raj Aryal" },
      { name: "Assoc. Prof. Dr. Bharat Ram Dhungana" },
      { name: "Assoc. Prof. Bijaya Lal Pradhan" },
      {
        name: "Assoc. Prof. Dr. Prakash Chandra Bhattarai",
        photo: "person-prakash-chandra-bhattarai.webp",
      },
      { name: "Assoc. Prof. Dr. Namraj Dhami" },
      { name: "Prof. Dr. Arhan Staphit" },
      { name: "Assoc. Prof. Dr. Rishikesh Pandey" },
    ],
    photos: Array.from({ length: 8 }, (_, i) => `bnrc-2022-${i + 1}.webp`),
    source:
      "https://bostoncollege.edu.np/bic-national-research-conference-2022/",
  },
  {
    slug: "bnrc-2021",
    edition: "1st BIC National Research Conference",
    name: "Management, Entrepreneurship, Economy and Finance",
    short: "BNRC-2021",
    year: 2021,
    dates: "27 November 2021",
    start: "2021-11-27",
    venue: "Hotel Siraichuli, Bharatpur, Chitwan",
    theme: "Management, Entrepreneurship, Economy and Finance",
    summary: [
      "The first BIC National Research Conference was organised by Boston International College with the support of the University Grants Commission (UGC), Nepal. It aimed to advance research in management and social sciences and to share the results of that research with the public.",
      "The conference was attended by scholars, researchers and professionals from many fields.",
    ],
    topics: [
      "Business and management",
      "Finance and banking",
      "E-commerce",
      "Operations management",
      "International business and trade",
      "Travel and tourism",
      "Entrepreneurship",
      "Human resource management",
      "Marketing",
      "Strategic management",
      "Customer relationship management",
      "Business, society and ethics",
      "Corporate governance",
      "Supply chain management",
      "Insurance and risk management",
      "E-governance",
      "Management education",
    ],
    objectives: [
      "Provide a platform for sharing research and professional experiences relevant to management and social sciences.",
      "Discuss reform opportunities, cross-country learning and collaboration in these domains.",
    ],
    stats: [
      ["25+", "Papers presented"],
      ["20+", "Technical sessions"],
      ["5", "Plenary sessions"],
      ["1", "Conference day"],
    ],
    support: "Supported by the University Grants Commission (UGC), Nepal",
    plenaryTitle: "Plenary speakers",
    plenary: [
      {
        name: "Prof. Mahananda Chalise",
        photo: "person-mahananda-chalise.webp",
      },
      {
        name: "Assoc. Prof. Prakash Chandra Bhattarai, PhD",
        photo: "person-prakash-chandra-bhattarai.webp",
      },
      { name: "Assoc. Prof. Bharat Ram Dhungana, PhD" },
      { name: "Assoc. Prof. Bijaya Lal Pradhan, PhD" },
      { name: "Assoc. Prof. Namraj Dhami, PhD" },
    ],
    source:
      "https://bostoncollege.edu.np/bic-national-research-conference-2021/",
  },
];

export const conferenceBySlug = (slug: string) =>
  CONFERENCES.find((c) => c.slug === slug);
