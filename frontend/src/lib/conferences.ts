/**
 * Past BIC research conferences.
 *
 * Sources, all published by Boston International College:
 * - BNRC-2021 and BNRC-2022: their pages on bostoncollege.edu.np.
 * - BICIC-DSBIGA 2025: its page on bostoncollege.edu.np and the printed
 *   proceedings (papers, authors and the day programme come from the proceedings).
 * - BICIC-ASDAIIGC 2026: the final Program and Presentation Schedule and the
 *   proceedings, both posted on bostoncollege.edu.np. Where the printed
 *   proceedings and the final schedule differ (late changes), the final
 *   schedule wins. Names follow the RMC's canonical list
 *   (e.g. "Prof. Dr. Atul Kumar", "Dr. Niranjan Devkota").
 *
 * Photos are kept on the server in media/conferences/ and served from
 * /api/media/conferences/. Future conferences, with calls for papers and
 * registration, will come from the database instead.
 */

export type Person = {
  name: string;
  role?: string;
  affiliation?: string;
  /** File name in media/conferences/, e.g. "person-sunil-pokharel.webp". */
  photo?: string;
};

/** Authors (presenting author first), title, and the paper ID when there is one. */
export type Paper = [authors: string, title: string, id?: string];

export type Session = {
  number: string;
  title: string;
  when: string;
  room: string;
  chair: string;
  moderator: string;
  online?: boolean;
  papers: Paper[];
};

export type Panel = {
  title: string;
  when: string;
  text?: string;
  moderator: string;
  members: Person[];
};

/** One row of the day programme: time, item, and who leads it. */
export type ProgramItem = [time: string, item: string, who?: string];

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
  guests?: Person[];
  plenaryTitle: string;
  plenary: Person[];
  program?: { day: string; items: ProgramItem[] }[];
  sessions?: Session[];
  panels?: Panel[];
  committees?: { title: string; members: Person[] }[];
  team?: string;
  photos?: string[];
  /** Official documents (proceedings, schedule) on the college website. */
  materials?: { label: string; note: string; href: string }[];
  source: string;
};

export const photoUrl = (file: string) => `/api/media/conferences/${file}`;

const BIC = "Boston International College";
const UPLOADS = "https://bostoncollege.edu.np/wp-content/uploads";

const BICIC_2026: Conference = {
  slug: "bicic-2026",
  edition: "2nd BIC International Conference",
  name: "Advancing Sustainable Development through Artificial Intelligence, Innovation, and Global Collaboration",
  short: "BICIC-ASDAIIGC 2026",
  year: 2026,
  dates: "27–28 November 2026 (Mangsir 11–12, 2083 B.S.)",
  start: "2026-11-27",
  venue: "Boston International College, Bharatpur, Chitwan, Nepal",
  theme:
    "Advancing Sustainable Development through Artificial Intelligence, Innovation, and Global Collaboration",
  summary: [
    "Building on the first international conference in 2025, the second BIC International Conference brought together scholars, practitioners, policymakers and students from Nepal and abroad to explore how artificial intelligence, innovation and global collaboration can advance sustainable development.",
    "Over two days the conference featured eleven keynote addresses and a special keynote, two panel discussions, and 106 research papers in twelve parallel technical sessions, three of them online for international presenters. The papers covered finance and FinTech, human resource management, education and digital pedagogy, governance and public policy, information technology, climate change and the green economy, marketing, tourism and entrepreneurship.",
  ],
  topics: [
    "AI and digital transformation",
    "Business and entrepreneurship",
    "Finance and FinTech",
    "Marketing analytics",
    "IT and data science",
    "Education and digital pedagogy",
    "Governance and public policy",
    "Climate change and the green economy",
    "Public health",
    "Tourism and hospitality",
  ],
  objectives: [
    "Explore how artificial intelligence, innovation and global collaboration can contribute to sustainable development.",
    "Bring scholars, practitioners, policymakers and students from Nepal and abroad into one academic forum.",
    "Encourage academic partnerships and lasting research collaboration.",
  ],
  stats: [
    ["106", "Research papers"],
    ["12", "Technical sessions"],
    ["12", "Keynote addresses"],
    ["2", "Panel discussions"],
  ],
  support:
    "Organised by Boston International College; proceedings accredited by the University Grants Commission (UGC), Nepal",
  guests: [
    {
      name: "Prof. Dr. Devendra Adhikari",
      role: "Chief Guest",
      affiliation: "Vice Chancellor, Pokhara University",
    },
    {
      name: "Hon. Ananda Bahadur Chand",
      role: "Distinguished Guest",
      affiliation: "Member of Parliament",
      photo: "person-ananda-bahadur-chand.webp",
    },
    {
      name: "Assoc. Prof. Dr. Bharat Ram Dhungana",
      role: "Distinguished Guest",
      affiliation: "Dean, Faculty of Management Studies, Pokhara University",
    },
  ],
  plenaryTitle: "Keynote speakers",
  plenary: [
    {
      name: "Prof. Dr. Atul Kumar",
      role: "Keynote I",
      affiliation: "Vice Chancellor, Vikrant University, Gwalior, India",
    },
    {
      name: "Prof. Dr. Roger Soler-i-Martí",
      role: "Keynote II",
      affiliation: "Universitat Pompeu Fabra, Barcelona, Spain",
    },
    {
      name: "Prof. Dr. Weng Marc Lim",
      role: "Keynote III (online)",
      affiliation: "Dean, Sunway Business School, Sunway University, Malaysia",
    },
    {
      name: "Prof. Dr. Alberto Lanzavecchia",
      role: "Keynote IV (online)",
      affiliation: "University of Padova, Italy",
    },
    {
      name: "Prof. Dr. Prakash Singh",
      role: "Keynote V (online)",
      affiliation:
        "Prince Musaid Bin Abdulrahman University, Riyadh, Saudi Arabia",
    },
    {
      name: "Prof. Dr. Bhupendra Kumar",
      role: "Keynote VI",
      affiliation:
        "Amity Business School, Amity University, Madhya Pradesh, India",
    },
    {
      name: "Prof. Dr. Narayan Prasad Paudel",
      role: "Keynote VII",
      affiliation: "Former Vice Chancellor, Mid-West University, Nepal",
    },
    {
      name: "Dr. Sojen Pradhan",
      role: "Special Keynote",
      affiliation: "University of Technology Sydney, Australia",
    },
    {
      name: "Prof. Dr. Awni Etaywe",
      role: "Keynote VIII (online)",
      affiliation:
        "Qatar University, Qatar; Charles Darwin University, Australia",
    },
    {
      name: "Prof. Dr. Archana Singh",
      role: "Keynote IX",
      affiliation: "MIT-WPU School of Management, Pune, India",
    },
    {
      name: "Prof. Dr. Sameer Jain",
      role: "Keynote X",
      affiliation: "NICMAR Business School, NICMAR University, Pune, India",
    },
    {
      name: "Prof. Dr. Saurav Negi",
      role: "Keynote XI",
      affiliation: "Modern College of Business and Science, Muscat, Oman",
    },
  ],
  program: [
    {
      day: "Day 1 · Friday, 27 November 2026",
      items: [
        ["07:00–08:00", "Registration and breakfast"],
        [
          "08:00–09:30",
          "Opening Session",
          "Chief Guest: Prof. Dr. Devendra Adhikari",
        ],
        ["09:30–10:00", "Keynote Speech I", "Prof. Dr. Atul Kumar"],
        ["10:00–10:30", "Keynote Speech II", "Prof. Dr. Roger Soler-i-Martí"],
        [
          "10:30–11:00",
          "Keynote Speech III (online)",
          "Prof. Dr. Weng Marc Lim",
        ],
        [
          "11:00–12:30",
          "Panel discussion: AI, Innovation and Global Collaboration (Academia–Industry Linkage)",
        ],
        ["12:30–13:30", "Lunch"],
        [
          "13:30–14:00",
          "Keynote Speech IV (online)",
          "Prof. Dr. Alberto Lanzavecchia",
        ],
        ["14:00–14:30", "Keynote Speech V (online)", "Prof. Dr. Prakash Singh"],
        ["14:30–17:00", "Parallel technical sessions I-A to I-D"],
        ["17:00–17:30", "Keynote Speech VI", "Prof. Dr. Bhupendra Kumar"],
        ["17:30", "Social networking and cultural programme"],
      ],
    },
    {
      day: "Day 2 · Saturday, 28 November 2026",
      items: [
        ["07:00–08:00", "Registration and breakfast"],
        [
          "08:00–08:15",
          "Keynote Speech VII",
          "Prof. Dr. Narayan Prasad Paudel",
        ],
        ["08:15–08:30", "Special Keynote Address", "Dr. Sojen Pradhan"],
        [
          "08:30–09:00",
          "Keynote Speech VIII (online)",
          "Prof. Dr. Awni Etaywe",
        ],
        ["09:00–10:30", "Parallel technical sessions II-A to II-D"],
        ["10:30–11:00", "Keynote Speech IX", "Prof. Dr. Archana Singh"],
        ["11:00–12:15", "Panel discussion: Multidisciplinary Research Trends"],
        ["12:15–13:15", "Lunch"],
        ["13:15–15:00", "Parallel technical sessions III-A to III-D"],
        ["15:00–15:30", "Keynote Speech X", "Prof. Dr. Sameer Jain"],
        ["15:30–16:00", "Keynote Speech XI", "Prof. Dr. Saurav Negi"],
        ["16:00–16:45", "Valedictory Session and Token of Love"],
        ["17:00", "Tea; sightseeing trip to Sauraha"],
      ],
    },
  ],
  sessions: [
    {
      number: "I-A",
      title:
        "Human Resource Management and Organizational Excellence; Marketing Analytics and FinTech (AI in Business)",
      when: "Day 1 · 14:30–17:00",
      room: "Classroom Block E (BE-118), on Zoom",
      online: true,
      chair: "Dr. Bharat Singh Thapa",
      moderator: "Mr. Prem Nath Gaire",
      papers: [
        [
          "Vishranti Raut",
          "Reimagining Human Resource Management Through Artificial Intelligence: Building Organizational Excellence for a Sustainable Future",
          "IA-01",
        ],
        [
          "Eeshu Ajwani",
          "The Impact of AI Dependence on Employee Critical Thinking, Emotional Regulation, and Workplace Decision-Making: An Empirical Study of Business Sectors in Nagpur",
          "IA-02",
        ],
        [
          "Syeda Sadia Fatima",
          "Artificial Intelligence Adoption and Managerial Decision-Making: The Role of Human–AI Collaboration and Managerial AI Literacy",
          "IA-03",
        ],
        [
          "Sherin Shah P P",
          "Artificial Intelligence Anxiety in the Workplace: A Bibliometric Analysis of Research Trends, Themes, and Emerging Directions",
          "IA-04",
        ],
        [
          "Maninder Singh Saini",
          "Spiritual Intelligence and Sustainable HRM: Fostering Employee Well-Being in Society 6.0",
          "IA-05",
        ],
        [
          "Kyaw Myat Min",
          "The Impact of Learning Evaluation Factors on Employee Performance of FMCG Industry in Malaysia on Cloud-Based Computing Training Course: Mediating Role of Transfer Design and Transfer Motivation",
          "IA-06",
        ],
        [
          "J. Ganesh Kumar",
          "Bridging the Skill-Retention Gap: Evaluating Strategic Upskilling as a Buffer Against Labor Poaching in Woven Apparel Industry",
          "IA-07",
        ],
        [
          "Prof. Dr. Moid U Ahmad",
          "Artificial Intelligence and Management Control Systems: A Bibliometric Study",
          "IA-08",
        ],
        [
          "Khushbu Agrawal",
          "Socioemotional Wealth and Strategic Decision-Making in Indian Family-Owned Businesses: An Empirical Investigation",
          "IA-09",
        ],
        [
          "Dr. N. Kavitha",
          "Green Insights: Artificial Intelligence and Marketing Analytics as Catalysts for Sustainable Consumer Choices",
          "IA-10",
        ],
        [
          "Dr. Rajeev Kumar",
          "From Predictive Insights to Sustainable Consumption: An AI-Driven Marketing Analytics Framework for Understanding Consumer Behavior and Advancing Sustainable Development",
          "IA-11",
        ],
        [
          "Nikita Santosh Gour",
          "Exploring the Role of Generative AI in Social Media Marketing: Opportunities, Challenges and Its Impact on Consumer Engagement",
          "IA-12",
        ],
        [
          "Tejas Walokar",
          "From Digital Convenience to Financial Resilience: Examining the Role of FinTech Adoption among Urban Consumers",
          "IA-13",
        ],
        [
          "Sahil Suresh Dangat",
          "From Access to Usage: Technology-Enabled Financial Inclusion in India's Journey toward AtmaNirbhar Bharat",
          "IA-14",
        ],
        [
          "Avishek Bhandari",
          "Sustainable Finance and Financial Performance of Nepalese Commercial Banks",
          "IA-15",
        ],
      ],
    },
    {
      number: "I-B",
      title: "Economics, Financial Inclusion, and Sustainable Finance",
      when: "Day 1 · 14:30–17:00",
      room: "Classroom Block M (BM-211)",
      chair: "Prof. Dr. Ram Chandra Dhakal",
      moderator: "Mr. Jagadish Timilsina",
      papers: [
        [
          "Bachchu Ram Ghimire",
          "Monetary Policy Transmission in the Digital Age: How Digital Payments and FinTech Are Changing the Interest Rate Channel in Nepal",
          "IB-01",
        ],
        [
          "Ishwari Prasad Bhusal",
          "Macroeconomic Conditions, Monetary Transmission and Profitability of Nepalese Financial Institutions: A Dynamic Panel Analysis",
          "IB-02",
        ],
        [
          "Sadhana Adhikari",
          "Heterogeneity in Inflation Perceptions and Its Impact on Financial Decision-Making Among Millennial Households in Nepal",
          "IB-03",
        ],
        [
          "Arun Timilsina",
          "Study of Determinants and Potential of Nepalese Bilateral Import: Evidence from Panel Gravity Model",
          "IB-04",
        ],
        [
          "Prabin Khanal",
          "Gender, Education and Employment in Nepal: Does Schooling Narrow the Employment Gap?",
          "IB-05",
        ],
        [
          "Upendra Sunar",
          "The Impact of Part-Time Employment on the Financial Independence of Students in Sudurpaschim Province, Nepal",
          "IB-06",
        ],
        [
          "Sampada Dhakal",
          "Navigating the Digital-Financial Divide: A Structural Equation Model of Financial Capability and Behavior among Semi-Urban Youth in Nepal",
          "IB-07",
        ],
        [
          "Dhan Bahadur Lowar",
          "Modeling ESG-Driven Investment Decisions in an Emerging Market: Evidence from Nepalese Investors Using PLS-SEM and Artificial Neural Network Analysis",
          "IB-08",
        ],
      ],
    },
    {
      number: "I-C",
      title: "Finance, Banking, Insurance, and FinTech",
      when: "Day 1 · 14:30–17:00",
      room: "Classroom Block M (BM-212)",
      chair: "Dr. Rabindra Ghimire",
      moderator: "Mr. Devendra Chapagain",
      papers: [
        [
          "Indra Raj Subedi",
          "Marketing Priorities of Life Insurance Agents and Their Impact on Business Performance: Unraveling the Sales Framing Paradox in an Emerging Economy - Evidence from Nepal",
          "IC-01",
        ],
        [
          "Pradeep KC",
          "Mapping the Intersection of Emotional Intelligence and Financial Resiliency (2022–2026): A Scopus-Based Bibliometric Analysis",
          "IC-02",
        ],
        [
          "Purnima Lawaju",
          "Financial Literacy in Green Investment among Generation Z: An Evidence from Kathmandu Valley, Nepal",
          "IC-03",
        ],
        [
          "Bishowa Raj Adhikari",
          "FinTech, Digitalization, and Bank Performance: A Bibliometric Analysis and Thematic Review",
          "IC-04",
        ],
        [
          "Manisha Thapa",
          "Agentic Artificial Intelligence in Finance: A Bibliometric Analysis of Research Trends, Intellectual Structure, and Emerging Opportunities",
          "IC-05",
        ],
        [
          "Prakriti Sharma",
          "Adoption of QR-Based Payment System among Graduate Students of Nepal: Application of Technology Acceptance Model",
          "IC-06",
        ],
        [
          "Nishesh Thapa",
          "Impact of Cashless Transaction on Spending Patterns of Students in Chitwan",
          "IC-07",
        ],
        [
          "Kabita Timilsaina",
          "Impact of Digital Payment Convenience on Impulse Buying Behavior among University Students in Chitwan",
          "IC-08",
        ],
        [
          "Niruta Subedi",
          "Users' Perception Toward Cyber Security in Banking Sector: Empirical Evidence from Kathmandu Valley, Nepal",
          "IC-09",
        ],
        [
          "Raksha Rijal",
          "Cyber Security Awareness and Its Impact on Digital Payment Usage among Youth in Semi-Urban Economy",
          "IC-10",
        ],
      ],
    },
    {
      number: "I-D",
      title: "Digital Marketing, Consumer Behavior, Tourism, and Supply Chain",
      when: "Day 1 · 14:30–17:00",
      room: "Conference Hall (BJ-130)",
      chair: "Dr. Sojen Pradhan",
      moderator: "Mr. Shikhar Lamichhane",
      papers: [
        [
          "Sumnima Rai",
          "Impact of AI-Generated Content on Consumer Purchase Intention and Brand Authenticity in Nepal",
          "ID-01",
        ],
        [
          "Diwash Amgain",
          "AI-Generated Aspirational Advertising and Gen Z's Impulse Buying Intention in Chitwan",
          "ID-02",
        ],
        [
          "Arjun Bhattarai",
          "Impact of Digital Marketing on Sales Growth and Financial Performance of Small Businesses in Tulsipur, Nepal",
          "ID-03",
        ],
        [
          "Anjali Gurung",
          "Customer Satisfaction Toward Online Shopping Among University Students in Chitwan, Nepal",
          "ID-04",
        ],
        [
          "Kabita Khattri",
          "Consumer Attitudes and Purchase Behavior toward Organic Products: An Empirical Evidence from Chitwan District, Nepal",
          "ID-05",
        ],
        [
          "Aishwarya Bhattarai",
          "Outfit Repetition Concern and Clothing Purchase Intention: The Mediating Role of Social Appearance Anxiety Among Undergraduate Students in Chitwan, Nepal",
          "ID-06",
        ],
        [
          "Bikash Adhikari",
          "Determinants of Impulsive Buying in the Beauty Industry among Young Consumers in Chitwan, Nepal: Examining the Moderating Effect of FoMO",
          "ID-07",
        ],
        [
          "Dillu Prasad Dhungana",
          "Digital Marketing and Sustainable Tourism: A Conceptual Framework for Emerging Destinations",
          "ID-08",
        ],
        [
          "Bhim Rai",
          "Nature-Based Solutions for Sustainable Tourism: A Global Mapping Bibliometric Analysis",
          "ID-09",
        ],
        [
          "Sonila Shakya",
          "Mapping the Research Landscape of Agricultural Supply Chain Performance: A Bibliometric Analysis",
          "ID-10",
        ],
      ],
    },
    {
      number: "II-A",
      title: "Business Innovation and Entrepreneurship",
      when: "Day 2 · 09:00–10:30",
      room: "Conference Hall (BJ-130)",
      chair: "Dr. Govinda KC",
      moderator: "Ms. Shradhda Bista",
      papers: [
        [
          "Keshab Khadka",
          "Mapping Sustainable Entrepreneurship Education in Higher Education: Global Research Evolution and Emerging Trends",
          "IIA-01",
        ],
        [
          "Prem Nath Gaire",
          "Policy Mimicry without Capability? Benchmarking Nepal's Entrepreneurship Promotion against the Global Evidence Base",
          "IIA-02",
        ],
        [
          "Prabina Shah",
          "Entrepreneurial Resilience Under Recurring Uncertainty: How Early-Stage Entrepreneurs Navigate, Adapt to, and Recover from Disruptions in Nepal",
          "IIA-03",
        ],
        [
          "Ganesh Sapkota",
          "Psychological Factors, Cognitive Processes and Government Support Influencing Entrepreneurial Intention among University Students and Graduates in Chitwan, Nepal",
          "IIA-04",
        ],
        [
          "Himanshu Bharti",
          "AI Tool Perceptions and Entrepreneurial Intention among University Students in Bagmati Province, Nepal",
          "IIA-05",
        ],
        [
          "Rupa Chhatkuli",
          "Influence of Social Media Exposure on Entrepreneurial Intention among University Students in Chitwan, Nepal",
          "IIA-06",
        ],
        [
          "Sinja Subedi",
          "Sustainable Waste Management and Resources Utilization Practices among Small Business in Bharatpur: A Study of Selected Enterprises",
          "IIA-07",
        ],
      ],
    },
    {
      number: "II-B",
      title: "Information Technology, Data Science, and Cybersecurity",
      when: "Day 2 · 09:00–10:30",
      room: "Classroom Block M (BM-211)",
      chair: "Dr. Basanta Adhikari",
      moderator: "Ms. Sarita Thapa",
      papers: [
        [
          "Siddanta Sodari",
          "Verifiable Privacy for AI-Assisted Journaling Using Attested Inference and Blockchain Receipts",
          "IIB-01",
        ],
        [
          "Ravi Tiwari",
          "Geometric Midpoint Pathfinding (GMP): A Deterministic, Zero-Preprocessing Sampling-Based Planner",
          "IIB-02",
        ],
        [
          "Ramesh Khanal",
          "An Inferential Statistical Comparison of Newton-Raphson and Secant Methods for Convergence in Solving Nonlinear Equations",
          "IIB-03",
        ],
        [
          "Diya Thapa",
          "Impact of Data Quality Dimensions on Business Decision-Making Quality in Organizations of Bharatpur Metropolitan City",
          "IIB-04",
        ],
        [
          "Devendra Chapagain",
          "RealPhish: An Algorithm for Real-Time Email Phishing Detection",
          "IIB-05",
        ],
        [
          "Bipin Timilsina",
          "Factors Influencing Online Shopping Scam Prevention Behavior among University Students in Bharatpur",
          "IIB-06",
        ],
        [
          "Most Rezwana Nishat Leana",
          "The Necessity of AI-Driven Digital Transformation for Sustainable Energy Management in Smart City Infrastructure",
          "IIB-07",
        ],
      ],
    },
    {
      number: "II-C",
      title:
        "Governance, Public Policy, and Social Innovation; Climate Change, Environment, and Green Economy",
      when: "Day 2 · 09:00–10:30",
      room: "Classroom Block E (BE-118), on Zoom",
      online: true,
      chair: "Dr. Bharat Singh Thapa",
      moderator: "Mr. Min Prasad Dawadi",
      papers: [
        [
          "Md. Rokibul Islam",
          "Artificial Intelligence for Sustainable Development: A Doctrinal Analysis of Legal and Policy Frameworks for Responsible Decision-Making and Social Innovation",
          "IIC-01",
        ],
        [
          "Pratham Singh",
          "Governing the Algorithm: Reimagining Public Policy for Accountable AI-Enabled Governance",
          "IIC-02",
        ],
        [
          "Yuvraj Shrivastav",
          "Algorithmic Welfare Governance and the Erosion of Administrative Due Process",
          "IIC-03",
        ],
        [
          "Prabin Chauhan Chhetri",
          "Bribery in India: Does Firms' Experience with Corruption Shape Their Perception?",
          "IIC-04",
        ],
        [
          "Saurabh Kumar",
          "Famine Governance and Climate-Resilient Food Security: Lessons from Colonial Bihar (1850–1900) for Sustainable Development and AI-Enabled Early Warning",
          "IIC-05",
        ],
        [
          "Miraj Hosen",
          "Algorithmic River Trusteeship from the Himalayan Tributaries of Nepal to the Bengal Delta of Bangladesh",
          "IIC-06",
        ],
        [
          "Sunidhi",
          "AI-Driven Ecotourism and Entrepreneurial Resilience in Highly Sensitive Alpine Zones: A Comparative Study of Ladakh and Upper Himachal Pradesh",
          "IIC-07",
        ],
        [
          "Abhishek Chaudhary",
          "AI-Based Landslide Risk Assessment and Route-Based Prediction System",
          "IIC-08",
        ],
        [
          "Naveen Sangwan",
          "A Mathematical and Computational Framework for Air Pollution Modeling, Forecasting, and Mitigation in Delhi",
          "IIC-09",
        ],
        [
          "Niranjan Nag",
          "Integrated GIS and Machine Learning Framework for Groundwater Quality Assessment and Mapping in Jharkhand, India",
          "IIC-10",
        ],
        [
          "Alene Eyasu",
          "Development of an Automatic Garment Defect Recognition System Using a Machine Learning Approach",
          "IIC-11",
        ],
        [
          "Avishek Bhandari",
          "Financial Inclusion and Economic Empowerment among Dalit Households in Achham and Baitadi Districts, Nepal: Implications for Entrepreneurship, Employment, and Income Generation",
          "IIC-12",
        ],
      ],
    },
    {
      number: "II-D",
      title:
        "Governance, Public Policy, Social Inclusion, and Sustainable Development",
      when: "Day 2 · 09:00–10:30",
      room: "Classroom Block M (BM-212)",
      chair: "Dr. Niranjan Devkota",
      moderator: "Mr. Shiva Raj Bartaula",
      papers: [
        [
          "Bharat K.C.",
          "Politics-Administration Relationship in Nepal's Local Government: An Analysis of the Local Government Operation Act, 2017",
          "IID-01",
        ],
        [
          "Anil Rai",
          "Beyond Rights-Based Language: Framing, Voice and Visibility of Persons with Disabilities in Nepali Regional Newspapers, 2024",
          "IID-02",
        ],
        [
          "Surya Prasad Sharma",
          "Employment Transition Patterns and Motivations for Entering Gig Work: A Global Bibliometric Review (2016–2026)",
          "IID-03",
        ],
        [
          "Neha Gautam",
          "Impact of Artificial Intelligence on Jobs and Education in Semi-Urban Economy of Nepal",
          "IID-04",
        ],
        [
          "Majibur Rahman Siddique",
          "Industry 6.0 and its Enabling Technologies for Sustainable Industrial Development: A Conceptual Framework for Global South",
          "IID-05",
        ],
        [
          "Prithvi Raj Awasthi",
          "Gendered Attendance Gaps and In-class Performance: Navigating Blended Learning from Screen to Campus Desk",
          "IID-06",
        ],
        [
          "Dilli Ram Paudel",
          "Teachers' Struggles and Challenges to Maintain Equity in Diverse Classrooms of Kathmandu",
          "IID-07",
        ],
      ],
    },
    {
      number: "III-A",
      title:
        "Education, Learning Technologies, and Digital Pedagogy; Management Education and Emerging Technologies",
      when: "Day 2 · 13:15–15:00",
      room: "Classroom Block E (BE-118), on Zoom",
      online: true,
      chair: "Dr. Sojen Pradhan",
      moderator: "Ms. Prabina Shah",
      papers: [
        [
          "Dr. Naraginti Amareswaran Reddy",
          "Beyond the Screen: An Anchored Framework for Human-Centered Digital Pedagogy in the Age of Generative AI",
          "IIIA-01",
        ],
        [
          "Rajnish Kumar",
          "From Digital Divide to Digital Agency: Reimagining AI-Driven Education, Human-Centered Pedagogy and Educational Equity in the Global South",
          "IIIA-02",
        ],
        [
          "Gaurangi Munje",
          "Gamification as a Digital Pedagogy Tool: Its Impact on Student Motivation and Retention in Management Undergraduate Students",
          "IIIA-03",
        ],
        [
          "Talha Hyder",
          "Comparative Analysis of the Usage of Generative AI Among the Undergraduate Students in Private and Public Universities in Karachi",
          "IIIA-04",
        ],
        [
          "Tasnim Jahan",
          "Role of Universities in Promoting Artificial Intelligence for Sustainable Development",
          "IIIA-05",
        ],
        [
          "Hassan Mallam Ibrahim",
          "Adopting Cloud-Based Library Management Systems to Enhance E-Content Access in Smart Learning Environments: Evidence from Nigerian University Libraries",
          "IIIA-06",
        ],
        [
          "Mukund Bhade",
          "Generative AI and Entrepreneurial Intentions of MBA Students",
          "IIIA-07",
        ],
        [
          "Dr. N. Moratanch",
          "Detection of AI-Generated Texts: A Hybrid Multi-Kernel CNN and DistilBERT-Based Approach",
          "IIIA-08",
        ],
        [
          "Shagun Malhotra",
          "Vehicle-to-Vehicle Communication for Road Safety: Design and Prototype Evaluation",
          "IIIA-09",
        ],
      ],
    },
    {
      number: "III-B",
      title:
        "Human Resource Management, Leadership, and Organizational Excellence",
      when: "Day 2 · 13:15–15:00",
      room: "Classroom Block M (BM-211)",
      chair: "Dr. Sudip Wagle",
      moderator: "Mr. Arun Timilsina",
      papers: [
        [
          "Prem Bahadur Singh",
          "The Mediating Roles of Organizational Learning and Management Attention on Firm Performance: Empirical Evidence from Nepalese Commercial Banks",
          "IIIB-01",
        ],
        [
          "Jyoti Silal",
          "Factors Affecting Employee Job Satisfaction in Commercial Banks of Mahendranagar, Nepal",
          "IIIB-02",
        ],
        [
          "Oshu Neupane",
          "Strategic Human Capital Investment and Employee Productivity in Nepal's Financial Service Sector: The Mediating Role of Employee Engagement",
          "IIIB-03",
        ],
        [
          "Shree Krishna Thapa",
          "Artificial Intelligence Adoption and Organizational Performance: A Systematic Literature Review with a Focus on Nepalese Businesses",
          "IIIB-04",
        ],
        [
          "Sunetra Pradhanang",
          "Ethical Leadership and Customer Loyalty in Nepalese Commercial Banks: The Mediating Role of Consumer Trust",
          "IIIB-05",
        ],
        [
          "Aarati Bhattarai",
          "E-Banking Service Quality and Its Influence on Customer Satisfaction and Loyalty in Nepalese Banking Sector",
          "IIIB-06",
        ],
        [
          "Dipesh Rai",
          "The Impact of Principal's Leadership Style on Teacher Job Satisfaction in Private Secondary Schools in Chitwan, Nepal",
          "IIIB-07",
        ],
      ],
    },
    {
      number: "III-C",
      title: "Higher Education, Student Well-being, and Digital Behavior",
      when: "Day 2 · 13:15–15:00",
      room: "Classroom Block M (BM-212)",
      chair: "Dr. Niranjan Devkota",
      moderator: "Mr. Puspa Raj Adhikari",
      papers: [
        [
          "Min Prasad Dawadi",
          "The Changing Landscape of English Language Teaching: Mapping the Shift from ICT Integration to Generative AI through Bibliometric Analysis and Systematic Review",
          "IIIC-01",
        ],
        [
          "Sanskriti Bhusal",
          "Effect of Personalized Early-Warning Interventions on Academic Performance: A Review of Experimental Evidence",
          "IIIC-02",
        ],
        [
          "Sarita Thapa",
          "Factors Influencing College Selection Among Undergraduate Students in Bharatpur Metropolitan City",
          "IIIC-03",
        ],
        [
          "Chum Bahadur Thapa Magar",
          "Impact of Habitual Multitasking with Entertainment Apps on Academic Focus in Chitwan",
          "IIIC-04",
        ],
        [
          "Shova Thapa",
          "Problematic Social Media Use and Academic Procrastination among Undergraduate Students in Chitwan: The Mediating Role of Self-Control",
          "IIIC-05",
        ],
        [
          "Shushma Neupane",
          "Impact of Doomscrolling on Mental Well-being and Attention Span Among University Students in Chitwan",
          "IIIC-06",
        ],
        [
          "Ram Gopal Yadav",
          "Dopamine Overload: Impact of Short-Video Apps on Mental Stress Among Management Students in Urban Economy",
          "IIIC-07",
        ],
      ],
    },
    {
      number: "III-D",
      title: "Artificial Intelligence in Education and Learning Technologies",
      when: "Day 2 · 13:15–15:00",
      room: "Conference Hall (BJ-130)",
      chair: "Dr. Rabindra Ghimire",
      moderator: "Ms. Shradhda Bista",
      papers: [
        [
          "Dr. Sujeet Kumar Dwivedi",
          "A Study on the Role of Artificial Intelligence in Teacher Education Program",
          "IIID-01",
        ],
        [
          "Shyam Krishna Adhikari",
          "Bridging Faculty AI Competence and Student Success: The Mediating Role of AI-Integrated Teaching Practices in Nepalese Higher Education",
          "IIID-02",
        ],
        [
          "Bishnu Giri",
          "Artificial Intelligence and Student Thinking: Investigating the Creativity Associated with AI in Higher Learning Institutions",
          "IIID-03",
        ],
        [
          "Sunina Adhikari",
          "AI Integration in Learning and Its Impact on Critical Thinking Skills among University Students in Urban Economy in Nepal",
          "IIID-04",
        ],
        [
          "Subina Bhatta",
          "Determinants of Artificial Intelligence Perception Among Gen Z in Nepal: A Structural Equation Modeling Approach",
          "IIID-05",
        ],
        [
          "Karuna Poudel",
          "Ethical Concern and Data Privacy Issues of AI Usage Among Undergraduate Students in Chitwan",
          "IIID-06",
        ],
        [
          "Aishwarya Pathak",
          "Financial Stress and Money Management Practices Among University Students in Chitwan",
          "IIID-07",
        ],
      ],
    },
  ],
  panels: [
    {
      title:
        "Artificial Intelligence, Innovation, and Global Collaboration (Academia–Industry Linkage)",
      when: "Day 1 · 11:00–12:30",
      moderator: "Mr. Prem Nath Gaire",
      members: [
        {
          name: "Prof. Dr. Archana Singh",
          affiliation: "MIT-WPU School of Management, Pune, India",
        },
        {
          name: "Dr. Sojen Pradhan",
          affiliation: "University of Technology Sydney, Australia",
        },
        {
          name: "Prof. Dr. Sameer Jain",
          affiliation: "NICMAR University, Pune, India",
        },
        { name: "Dr. Basanta Adhikari" },
        { name: "Mr. Youg Raj Osti" },
      ],
    },
    {
      title: "Multidisciplinary Research Trends",
      when: "Day 2 · 11:00–12:15",
      moderator: "Ms. Prabina Shah",
      members: [
        {
          name: "Prof. Dr. Atul Kumar",
          affiliation: "Vikrant University, Gwalior, India",
        },
        {
          name: "Prof. Dr. Roger Soler-i-Martí",
          affiliation: "Universitat Pompeu Fabra, Barcelona, Spain",
        },
        {
          name: "Prof. Dr. Narayan Prasad Paudel",
          affiliation: "Former Vice Chancellor, Mid-West University, Nepal",
        },
        {
          name: "Prof. Dr. Saurav Negi",
          affiliation: "Modern College of Business and Science, Muscat, Oman",
        },
      ],
    },
  ],
  committees: [
    {
      title: "Organising committee",
      members: [
        {
          name: "Dr. Sunil Pokharel",
          role: "Conference Convenor",
          affiliation: `Head, Research Management Cell, ${BIC}`,
          photo: "person-sunil-pokharel.webp",
        },
        {
          name: "Mr. Min Prasad Dawadi",
          role: "Conference Secretary",
          affiliation: `IQAC Coordinator, ${BIC}`,
          photo: "person-min-prasad-dawadi.webp",
        },
        {
          name: "Ms. Shradhda Bista",
          role: "Conference Co-Secretary",
          affiliation: `Research Officer, ${BIC}`,
          photo: "person-shradhda-bista.webp",
        },
        {
          name: "Mr. Prem Nath Gaire",
          role: "Managing Editor",
          affiliation: `Assistant Director, Academic Activities, Skills and Collaboration, ${BIC}`,
        },
      ],
    },
    {
      title: "Advisory committee",
      members: [
        { name: "Ms. Shneha Bam", affiliation: `Chairperson, ${BIC}` },
        { name: "Mr. Raju Tamang", affiliation: `Executive Director, ${BIC}` },
        {
          name: "Prof. Dr. Devendra Adhikari",
          affiliation: "Vice Chancellor, Pokhara University",
        },
        {
          name: "Prof. Dr. Atul Kumar",
          affiliation: "Vice Chancellor, Vikrant University, Gwalior, India",
        },
        {
          name: "Prof. Dr. Narayan Prasad Paudel",
          affiliation: "Former Vice Chancellor, Mid-West University",
        },
        {
          name: "Assoc. Prof. Dr. Bharat Ram Dhungana",
          affiliation:
            "Dean, Faculty of Management Studies, Pokhara University",
        },
        {
          name: "Prof. Dr. Alberto Lanzavecchia",
          affiliation: "University of Padova, Italy",
        },
        {
          name: "Dr. Niranjan Devkota",
          affiliation: "Policy Research Institute, Kathmandu",
        },
      ],
    },
    {
      title: "Editorial committee",
      members: [
        { name: "Dr. Niranjan Devkota" },
        { name: "Dr. Sunil Pokharel", photo: "person-sunil-pokharel.webp" },
        { name: "Dr. Sudip Wagle" },
        { name: "Dr. Govinda KC" },
        { name: "Prof. Dr. Archana Singh" },
      ],
    },
  ],
  team: "Production team: Manish Kandel (design and layout), Pratik Mahato (IT), Shankar Bhusal and Himanshu Bharti.",
  materials: [
    {
      label: "Conference proceedings",
      note: "Abstracts of all 106 papers, with the committees and the full schedule.",
      href: `${UPLOADS}/2026/11/Conference-Proceedings-2026.pdf`,
    },
    {
      label: "Program and presentation schedule",
      note: "The final programme, with rooms, session chairs and every paper's slot.",
      href: `${UPLOADS}/2026/11/BICIC-ASDAIIGC_2026_Program_and_Presentation_Schedule.pdf`,
    },
  ],
  source:
    "https://bostoncollege.edu.np/bic-announcements/2nd-bic-international-conference-2026-bicic-asdaiigc-2026-conference-materials/",
};

const S25_DAY1 = "Day 1 · 14:00–16:00";
const S25_DAY2 = "Day 2 · 09:00–11:00";

const BICIC_2025: Conference = {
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
    "Seventy-six research papers were presented in eight parallel technical sessions covering business, finance, management, information technology and emerging technologies such as artificial intelligence.",
  ],
  objectives: [
    "Advance scholarly dialogue and strengthen the research ecosystem within academic institutions.",
    "Bring together researchers from Nepal and abroad to explore contemporary trends, emerging ideas and diverse disciplines.",
    "Foster intellectual collaboration between academics and practitioners.",
  ],
  stats: [
    ["76", "Research papers"],
    ["8", "Technical sessions"],
    ["7", "Keynote speakers"],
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
      name: "Prof. Dr. Atul Kumar",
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
  program: [
    {
      day: "Day 1 · Friday, 28 November 2025",
      items: [
        ["07:30–09:00", "Registration and breakfast"],
        ["09:30–10:30", "Inauguration and welcome"],
        ["10:30–11:00", "Student-led cultural programme"],
        ["11:00–12:30", "Keynote and plenary session"],
        ["12:30–13:30", "Lunch"],
        ["14:00–16:00", "Parallel technical sessions I–IV"],
        ["16:00–16:30", "Social networking and cultural programme"],
        ["16:30–17:30", "Tharu dance and cultural showcase"],
      ],
    },
    {
      day: "Day 2 · Saturday, 29 November 2025",
      items: [
        ["07:00–09:00", "Registration and breakfast"],
        ["09:00–11:00", "Parallel technical sessions V–VIII"],
        [
          "11:00–12:30",
          "Panel discussion: Sustainable Business Transformation",
        ],
        ["12:30–13:30", "Lunch"],
        ["13:30–14:00", "Token of Love and certificate distribution"],
        ["14:00–14:45", "Valedictory session"],
      ],
    },
  ],
  sessions: [
    {
      number: "I",
      title: "Economics, Management and IT",
      when: S25_DAY1,
      room: "Conference Hall (BJ-130)",
      chair: "Dr. Niranjan Devkota",
      moderator: "Dr. Sunil Pokharel",
      papers: [
        [
          "Aayush Shrestha",
          "The Impact of CSR Initiatives on Customer Perceptions and Preferences in the Banking Sector: A Study of Himalayan Bank in Bharatpur",
        ],
        [
          "Alka Bista",
          "Impact of Digital Wallets on Spending Habit of Young Consumers in Nepal",
        ],
        [
          "Anirudra Tiwari",
          "Consumer Rights Awareness and Its Influence on Buying Decisions among Youth in Emerging Urban Centers",
        ],
        [
          "Anup Muni Bajracharya",
          "Digital Payment Adoption as a Sustainable Solution to Currency-Borne Pathogens: A Case from Bharatpur Metropolitan City, Nepal",
        ],
        [
          "Arun Timilsina",
          "Nonlinear Dynamics of Agriculture Output in Nepal under Environmental and Production Factors",
        ],
        [
          "Mandira Paudel and Bachchu Ram Ghimire",
          "Determinants of Consumer Psychology toward Online Marketing in Kathmandu Valley",
        ],
        [
          "Gopal Prasad Dhakal",
          "Forecasting the Electricity Consumption by Domestic and Industrial Sector in Nepal",
        ],
        ["Kishan Sharma", "Economic Volatility and Remittances in Nepal"],
        [
          "Shobha Kumari Regmi",
          "Determinants of Financial Inclusion in Nepal: The Role of Financial Literacy and Digital Finance",
        ],
      ],
    },
    {
      number: "II",
      title: "Management, IT, Finance and Marketing",
      when: S25_DAY1,
      room: "Classroom Block M (BM-211)",
      chair: "Dr. Gangaram Biswakarma",
      moderator: "Ms. Prabina Shah",
      papers: [
        [
          "Anil Kumar Panta",
          "Remote Monitoring and Face Recognition Security Enabled Smart Home Using IoT",
        ],
        [
          "Anushka Thapa Magar",
          "Users' Perspective and Comparative Analysis of Digital Wallets in Bharatpur, Nepal",
        ],
        [
          "Asmita Kafle",
          "Effect of College Internship Opportunities in the Capacity Development of BBA Students in Bharatpur",
        ],
        [
          "Bharat KC",
          "Effectiveness of Online Performance Appraisal System in Nepal Electricity Authority",
        ],
        [
          "Binisha Bhattarai",
          "Influence of Social Media and Digital Marketing on the Formation of Brand Loyalty in the Apparel Product",
        ],
        [
          "Bishal G.C.",
          "Effect of Capital Adequacy Ratio, Loan to Deposit Ratio, Operating Income Ratio, Non-Performing Loan, and Net Interest Margin on Profitability of Nepalese Commercial Banks",
        ],
        [
          "Ghanshyam Yadav and Rajiv Khanal",
          "Analyzing the Influence of Rural-to-Urban Migration on the Economic Activity and Financial Behavior of Migrant Households in Nepal",
        ],
        [
          "Nabin Kumar Shrestha",
          "Students' Ethical Awareness and Behavioral Intentions in the Use of AI Tools: A Review and Proposed Framework",
        ],
        [
          "Niruta Subedi",
          "Cybersecurity in Banking Sector: A Bibliometric and Science Mapping Study",
        ],
      ],
    },
    {
      number: "III",
      title: "Finance, Management and Insurance",
      when: S25_DAY1,
      room: "Classroom Block M (BM-212)",
      chair: "Dr. Bharat Singh Thapa",
      moderator: "Mr. Min Prasad Dawadi",
      papers: [
        [
          "Devi Poudel",
          "Customer Satisfaction and Loyalty: A Case Study of Nepal Telecom in Chitwan",
        ],
        [
          "Dhan Bahadur Lowar and Udaya Raj Poudel",
          "A Bibliometric Analysis of Environmental, Social, and Governance (ESG) Practices",
        ],
        [
          "Dilli Ram Regmi",
          "Impact of Dividend Announcement on Stock Price in Nepal Stock Exchange",
        ],
        [
          "Indra Raj Subedi and Dr. Sujit Kumar Mahapatro",
          "Reducing the Friction of Commitment: How Mobile Wallet Interoperability Enhances Sustainability in Nepal's Life Insurance Market",
        ],
        [
          "Indu Thapa",
          "The Differential Impact of Social Media Platforms and Content Formats on Consumer Preferences and Purchase Intent",
        ],
        [
          "Jagdish Timilsina",
          "Purchase Intentions of Electric Vehicles: An Exploration of Trends, Theories and Determinants",
        ],
        [
          "Krishna Thapa",
          "Building a Sustainable South Asia: Insights from Nepal and Regional SDG Progress",
        ],
        [
          "Majibur Siddique and Ramesh Kunwar",
          "Society 6.0 in Scholarly Discourse: A Bibliometric and Science Mapping Study",
        ],
        [
          "Purnima Lawaju, Suraj Khajju, Dr. Niranjan Devkota and Dr. Anup K.C.",
          "Examining Tourists' Behavioural Intention toward Regenerative Tourism in Nepal",
        ],
      ],
    },
    {
      number: "IV",
      title: "Finance and Management",
      when: S25_DAY1,
      room: "Seminar Hall (BE-118)",
      chair: "Dr. Rabindra Ghimire",
      moderator: "Mr. Puspa Raj Adhikari",
      papers: [
        [
          "Bishnu Prasad Marahatta",
          "Socio-economic Impact of Tourism in Chitwan, Nepal",
        ],
        [
          "Ishan Gaire and Diwash Amgain",
          "The Impact of Elections on Stock Market Returns of Nepalese Commercial Banks: An Event Study Analysis of Three Electoral Cycles",
        ],
        [
          "Ishma Lohani",
          "Influence of Customer Reviews and Comments on Online Buying Decisions in Bharatpur",
        ],
        [
          "Kamana Giri",
          "Peers' Influence in Career and Personal Decision Making: A Study among Undergraduate Students in Bharatpur",
        ],
        [
          "Kesh Bahadur Thapa",
          "Relationship Between HRM System and Employees' Performance in the Colleges of Bharatpur",
        ],
        [
          "Nirmal Lamsal and Dr. Dipendra Karki",
          "Emerging Trends and Challenges in E-Finance: Leveraging Technology for Financial Inclusion and Risk Management",
        ],
        [
          "Pradeep KC, Prof. Dr. Mahananda Chalise and Prof. Dr. Dilli Raj Sharma",
          "A Bibliometric Analysis of Organizational Leaders' Perception about Emotional Intelligence on Transformational Leadership",
        ],
        [
          "Prem Bahadur Khati",
          "Impact of Compensation Management on Employee Job Satisfaction of Nepalese Commercial Banks",
        ],
        [
          "Rohit Guragain",
          "Mapping the Dark Side of Social Media: A Bibliometric Review",
        ],
      ],
    },
    {
      number: "V",
      title: "Management, Finance, Entrepreneurship and Marketing",
      when: S25_DAY2,
      room: "Conference Hall (BJ-130)",
      chair: "Dr. Sudip Wagle",
      moderator: "Mr. Arun Timilsina",
      papers: [
        [
          "Milan Dura",
          "Stock Market Knowledge and Investment Behaviour of Bachelor Students in Chitwan",
        ],
        [
          "Nabin Nepali",
          "Effects of Brand Image on the Buying Behaviour of Two-Wheelers in Chitwan",
        ],
        [
          "Nikita Timilsina",
          "Service Quality and Customer Satisfaction of Telecommunication Industry in Chitwan",
        ],
        [
          "Nitasha Hamal",
          "Fintech Adoption and Digital Transformation in Chitwan",
        ],
        [
          "Puspa Raj Adhikari",
          "Women Entrepreneurship and Support Systems: A Literature Review",
        ],
        [
          "Rajiv Khanal, Upadesh Neupane, Arjun Gyawali, Rajim Chaudhari, Riya Jaiswal, Sanskrity Upadhyay and Swastika Sharma Bhusal",
          "Ethical Marketing and Blockchain-Based Authentication: A Unified Approach to Reducing Counterfeit Products in Lumbini Province, Nepal",
        ],
        [
          "Rajendra Singh Saud and Ranjana Kumari Danuwar",
          "Green Economy (GE) and Practices of Business Organizations in Nepal",
        ],
        [
          "Rusha Shrestha",
          "Determinants of Shoppers' Preference Using QR Codes: Moderating Role of Adaptive Innovativeness",
        ],
        [
          "Dr. Sunil Pokharel",
          "Financial Literacy and SMEs Sustainability in Rural Nepal: Examining the Mediating Roles of Access to Finance and Risk Attitude",
        ],
        [
          "Avishek Bhandari and Nrip Bahadur Kunwar",
          "Financing Constraints and Business Performance of Retail SMEs in Nepal: An Empirical Assessment",
        ],
      ],
    },
    {
      number: "VI",
      title: "Management and IT",
      when: S25_DAY2,
      room: "Classroom Block M (BM-211)",
      chair: "Assoc. Prof. Dr. Bharat Ram Dhungana",
      moderator: "Mr. Mohan Sapkota",
      papers: [
        [
          "Min Prasad Dawadi, Prem Nath Gaire, Shradhda Bista and Sujit Kumar Libi",
          "Determinants and Challenges of ICT Integration into the Classrooms of Business Schools in Chitwan: Teachers' Perspectives",
        ],
        [
          "Sadikshya Devkota",
          "Investment Decisions of Women Investors in the Stock Market in Chitwan",
        ],
        [
          "Pradip Aryal and Dr. Dipendra Karki",
          "Artificial Intelligence (AI) and Machine Learning in Finance: A Bibliometric Analysis of Research Trends (2015–2025) Using VOSviewer Software",
        ],
        [
          "Prashant Laudari",
          "Determinants of Career Choice among BBA Students: Evidence from Boston International College, Nepal",
        ],
        [
          "Prashiddha Basnet and Dr. Niranjan Devkota",
          "Mapping the Platform Economy and Labour Market Transformation: A Bibliometric Analysis",
        ],
        [
          "Rashmi Neupane",
          "Career Choice Behaviour of Female Students in Chitwan: A Cross-Sectional Study",
        ],
        [
          "Roshani Bhandari",
          "Customer Satisfaction towards Health Insurance Services in Bharatpur Hospital",
        ],
        [
          "Sabin Aryal and Sumit Pradhan",
          "Role of Remittances in Strengthening the Household Economy in Nepal: A Macroeconomic Perspective",
        ],
        [
          "Sabina Budhathoki and Dr. Niranjan Devkota",
          "Agricultural Transformation 2.0: A Bibliometric Study",
        ],
        [
          "Rakshya Bhandari and Dr. Dipendra Karki",
          "A Bibliometric Analysis of Cybersecurity Challenges Faced by Fintech Firms",
        ],
      ],
    },
    {
      number: "VII",
      title: "Management, IT and AI",
      when: S25_DAY2,
      room: "Classroom Block M (BM-212)",
      chair: "Dr. Dipendra Karki",
      moderator: "Mr. Prem Nath Gaire",
      papers: [
        [
          "Prabina Shah",
          "The Startup Ecosystem in Nepal through the Lens of the Quadruple Helix Model",
        ],
        [
          "Dr. Rabindra Ghimire and Dr. Shurendra Ghimire",
          "Factors Affecting Awareness, Curiosity and Perception towards ChatGPT among Nepalese Academia",
        ],
        [
          "Rachana Pandey and Ramesh Rawat",
          "Impact of Microfinance on Women Empowerment in Nepal",
        ],
        [
          "Sadhana Adhikari, Susina Adhikari, Subina Bhatta and Arati Bhattarai",
          "Digital Financial Literacy and Its Impact on Financial Decision-Making of Women: Evidence from Nepal",
        ],
        [
          "Pradiksha Lohani",
          "Customer Satisfaction towards Health Insurance Services in Bharatpur Hospital",
        ],
        [
          "Sagar Lamichhane",
          "Influence of Social Media Advertisement on Spending Behavior of Gen Z Users",
        ],
        [
          "Sarina Prajapati",
          "Mapping Research on Contributors' Perception of the Social Security Fund: A Bibliometric Approach",
        ],
        [
          "Shristy Acharya",
          "Influence of Social Media on Brand Awareness of Fast-Moving Consumer Goods in Chitwan",
        ],
        [
          "Shuvekshya Ghimire",
          "Customers' Acceptance of Anti-Money Laundering Practices by Banks in Kathmandu Valley",
        ],
        [
          "Hemanta Panthi, Ghanashyam Khanal, Dr. Niranjan Devkota and Chandra Khanal",
          "Beyond Forecasting: Bibliometric Evidence on the Emerging Role of LSTM in Climate Vulnerability Research",
        ],
      ],
    },
    {
      number: "VIII",
      title: "Entrepreneurship, Finance, Management and AI",
      when: S25_DAY2,
      room: "BIC Conference Hall",
      chair: "Dr. Nar Bahadur Bista",
      moderator: "Mr. Nabin Kumar Shrestha",
      papers: [
        [
          "Laxmi Prasad Dawadi",
          "Migration and Remittance Inflows in Nepal with Special Reference to Gandaki Province",
        ],
        [
          "Sapana Bharati and Dr. Dipendra Karki",
          "Evaluation of Behavioural Factors Influencing Investors' Investment Decisions",
        ],
        [
          "Shashi Bhusal and Bishnu Prasad Sharma",
          "Model Building and Forecasting of Nepal's Total Import Amount Using SARIMA Model",
        ],
        [
          "Sonam Bangshi",
          "Corporate Brand Equity and Customer Choice of Smartphone in Chitwan",
        ],
        [
          "Sugam Bhattarai",
          "The Impact of Social Media Advertisement on Consumer Buying Behavior in Chitwan",
        ],
        [
          "Sugam Upreti Chhetri",
          "A Study on Awareness and Use of AI Tools among Gen-Z Students in Chitwan",
        ],
        [
          "Er. Sujit Kumar Libi",
          "Financial Literacy, Behavioral Biases and Stock Investment Decisions among College Students",
        ],
        [
          "Sushila Raut, Dr. Dipendra Karki and Rosma Shakya",
          "Cybersecurity Challenges in E-Finance and Their Impact on Consumer Trust",
        ],
        [
          "Susta Sharma",
          "Employee Perception toward Citizen Investment Trust: A Bibliometric Perspective",
        ],
        [
          "Ujwal Paudel",
          "Study on the Impact of Influencer Marketing on Purchase Decisions among Gen Z in Chitwan",
        ],
      ],
    },
  ],
  panels: [
    {
      title:
        "Sustainable Business Transformation: Balancing Innovation, Profitability and Social Responsibility",
      when: "Day 2 · 11:00–12:30",
      text: "Leading academics and practitioners discussed how businesses can balance technological innovation, economic profitability and social obligations.",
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
        { name: "Puspa Raj Adhikari", photo: "person-puspa-raj-adhikari.webp" },
        { name: "Jagdish Timilsina", photo: "person-jagadish-timilsina.webp" },
        {
          name: "Nabin Kumar Shrestha",
          photo: "person-nabin-kumar-shrestha.webp",
        },
        { name: "Shikhar Lamichhane", photo: "person-shikhar-lamichhane.webp" },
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
          name: "Dr. Niranjan Devkota",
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
  photos: Array.from({ length: 16 }, (_, i) => `bicic-2025-${i + 1}.webp`),
  materials: [
    {
      label: "Conference proceedings",
      note: "Abstracts of all 76 papers, with the committees and the full schedule.",
      href: `${UPLOADS}/2026/04/Proceeding-1st-International-Conference.pdf`,
    },
  ],
  source: "https://bostoncollege.edu.np/bic-international-conference-2025/",
};

export const CONFERENCES: Conference[] = [
  BICIC_2026,
  BICIC_2025,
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
    photos: Array.from({ length: 5 }, (_, i) => `bnrc-2021-${i + 1}.webp`),
    source:
      "https://bostoncollege.edu.np/bic-national-research-conference-2021/",
  },
];

export const conferenceBySlug = (slug: string) =>
  CONFERENCES.find((c) => c.slug === slug);
