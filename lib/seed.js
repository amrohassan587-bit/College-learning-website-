'use strict';

function seedDemoCourses(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM courses').get();
  if (countRow.count > 0) return false;

  const insertCourse = db.prepare(`
    INSERT INTO courses (
      code, title, subtitle, description, category, level, platform,
      instructor, duration, external_url, cover_url, status, featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)
  `);

  const insertItem = db.prepare(`
    INSERT INTO course_items (
      course_id, module_title, title, item_type, url, content_text, duration, position
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertReview = db.prepare(`
    INSERT INTO reviews (course_id, student_token, student_name, rating, comment)
    VALUES (?, ?, ?, ?, ?)
  `);

  const courses = [
    {
      code: 'CS 101',
      title: 'Introduction to Computer Science & Programming',
      subtitle: 'Computational thinking, data structures, Python, C, and modern web fundamentals.',
      description:
        'A rigorous foundation in computer science covering abstraction, algorithms, memory, data structures, SQL, and software engineering. Curated with full video lectures, structured syllabus checkpoints, and reading notes so students can follow along step by step anywhere.',
      category: 'Computer Science',
      level: 'Beginner',
      platform: 'YouTube',
      instructor: 'David J. Malan (Harvard OCW)',
      duration: '11 weeks',
      external_url: 'https://cs50.harvard.edu/x/',
      cover_url: '/assets/covers/cs.jpg',
      featured: 1,
      items: [
        {
          module_title: 'Week 1 · Foundations',
          title: 'Lecture 0 — Computational Thinking & Scratch',
          item_type: 'link',
          url: 'https://www.youtube.com/watch?v=3LPJfIKxwWc',
          content_text: 'Focus on how binary represents numbers, letters, and images, and how algorithms express step-by-step solutions clearly.',
          duration: '1h 52m',
        },
        {
          module_title: 'Week 1 · Foundations',
          title: 'Study Guide: Binary, ASCII & Algorithmic Complexity',
          item_type: 'note',
          url: '',
          content_text:
            'Key takeaways from Week 1:\n\n• Every piece of digital information (text, color, audio) maps to bits and bytes.\n• RGB triples encode pixel colors using three 8-bit integers (0–255).\n• Compare linear search O(n) against binary search O(log n) — always confirm preconditions like sorted input before choosing binary search.\n• Write pseudocode with explicit base cases and loops before translating to code.',
          duration: '12m read',
        },
        {
          module_title: 'Week 2 · Systems & Memory',
          title: 'Official Course Portal & Problem Sets',
          item_type: 'link',
          url: 'https://cs50.harvard.edu/x/',
          content_text: 'Open the official course syllabus to access weekly problem sets, starter files, and coding lab instructions.',
          duration: 'Self-paced',
        },
      ],
      reviews: [
        {
          token: 'seed_student_nadia_01',
          name: 'Nadia K.',
          rating: 5,
          comment: 'Having the lectures and study summary right next to each other made exam prep so much calmer.',
        },
        {
          token: 'seed_student_omar_02',
          name: 'Omar T.',
          rating: 5,
          comment: 'Best introductory programming course available anywhere. Clear pacing from day one.',
        },
      ],
    },
    {
      code: 'MATH 204',
      title: 'Essence of Linear Algebra',
      subtitle: 'Geometric intuition for vectors, matrices, eigenvalues, and transformations.',
      description:
        'A visually grounded companion to university linear algebra. Instead of memorizing determinant formulas, each lecture builds geometric intuition for vector spaces, linear maps, change of basis, and eigenvectors.',
      category: 'Mathematics',
      level: 'Intermediate',
      platform: 'YouTube',
      instructor: 'Grant Sanderson (3Blue1Brown)',
      duration: '4 weeks',
      external_url: 'https://www.3blue1brown.com/topics/linear-algebra',
      cover_url: '/assets/covers/math.jpg',
      featured: 1,
      items: [
        {
          module_title: 'Module 1 · Vectors & Spaces',
          title: 'Vectors, What Even Are They?',
          item_type: 'link',
          url: 'https://www.youtube.com/watch?v=fNk_zzaMoSs',
          content_text: 'Compares the physics, computer science, and abstract mathematical views of vectors.',
          duration: '10m',
        },
        {
          module_title: 'Module 1 · Vectors & Spaces',
          title: 'Linear Combinations, Span, and Basis Vectors',
          item_type: 'link',
          url: 'https://www.youtube.com/watch?v=k7RM-ot2NWY',
          content_text: 'Understand why the choice of basis defines the coordinate system of every matrix.',
          duration: '10m',
        },
        {
          module_title: 'Module 2 · Exam Prep',
          title: 'Quick Formula Sheet & Practice Prompts',
          item_type: 'note',
          url: '',
          content_text:
            'Core definitions to master before the midterm:\n\n1. Linear independence: no vector in the set can be written as a linear combination of the others.\n2. Determinant: the signed scaling factor for area (2D) or volume (3D) under a transformation.\n3. Rank: the dimension of the column space (output space) of a transformation.\n4. Eigenvector: a nonzero vector whose direction remains unchanged (only scaled by λ) when transformed.',
          duration: '15m read',
        },
      ],
      reviews: [
        {
          token: 'seed_student_sara_03',
          name: 'Sara M.',
          rating: 5,
          comment: 'Finally understood eigenvectors visually after struggling with textbook proofs all semester.',
        },
      ],
    },
    {
      code: 'PHYS 180',
      title: 'Classical Mechanics & Engineering Dynamics',
      subtitle: 'Newtonian laws, conservation principles, orbital motion, and rigid body dynamics.',
      description:
        'MIT OpenCourseWare curriculum curated for undergraduate engineering and physics students. Covers kinematics, energy methods, momentum, angular momentum, harmonic oscillations, and central force orbits.',
      category: 'Engineering & Physics',
      level: 'Intermediate',
      platform: 'MIT OCW',
      instructor: 'MIT OpenCourseWare Faculty',
      duration: '12 weeks',
      external_url: 'https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/',
      cover_url: '/assets/covers/physics.jpg',
      featured: 0,
      items: [
        {
          module_title: 'Course Portal',
          title: 'MIT OCW 8.01SC — Full Syllabus & Problem Sets',
          item_type: 'link',
          url: 'https://ocw.mit.edu/courses/8-01sc-classical-mechanics-fall-2016/',
          content_text: 'Access complete lecture notes, worked example videos, and past exams directly on MIT OpenCourseWare.',
          duration: 'Full semester',
        },
        {
          module_title: 'Study Notes',
          title: 'Free-Body Diagram Checklist',
          item_type: 'note',
          url: '',
          content_text:
            'Always complete these four steps before writing ΣF = ma:\n\n1. Isolate the exact object of interest.\n2. Choose and label an explicit coordinate system (rotate axes for inclined planes!).\n3. Draw only external forces acting ON the body (never draw velocity or ma as forces).\n4. Check units and limiting cases (e.g., θ → 0° and θ → 90°).',
          duration: '8m read',
        },
      ],
      reviews: [
        {
          token: 'seed_student_karim_04',
          name: 'Karim H.',
          rating: 4,
          comment: 'Very thorough problem sets. Challenging, but great preparation for engineering exams.',
        },
      ],
    },
    {
      code: 'HUM 112',
      title: 'Justice: Ethics, Law & Political Philosophy',
      subtitle: 'A guided seminar exploring utilitarianism, rights, fairness, and civic reasoning.',
      description:
        'An engaging humanities seminar examining enduring moral dilemmas through the works of Aristotle, Kant, Mill, Locke, and Rawls. Ideal for general education requirements and seminar discussions.',
      category: 'Humanities',
      level: 'All Levels',
      platform: 'edX',
      instructor: 'Michael Sandel',
      duration: '8 weeks',
      external_url: 'https://www.edx.org/learn/ethics/harvard-university-justice',
      cover_url: '/assets/covers/humanities.jpg',
      featured: 0,
      items: [
        {
          module_title: 'Seminar Portal',
          title: 'edX Course Page & Reading Schedule',
          item_type: 'link',
          url: 'https://www.edx.org/learn/ethics/harvard-university-justice',
          content_text: 'Enroll to view weekly seminar discussions, primary text excerpts, and reflection prompts.',
          duration: '8 weeks',
        },
        {
          module_title: 'Discussion Guide',
          title: 'Essay Preparation & Framework Comparison',
          item_type: 'note',
          url: '',
          content_text:
            'When structuring your midterm argument essay, contrast at least two frameworks directly:\n\n• Utilitarianism (Bentham / Mill): Judges actions by their consequences for collective welfare.\n• Deontology (Kant): Evaluates actions by universalizable moral duty and respect for autonomy.\n• Justice as Fairness (Rawls): Uses the veil of ignorance to design impartial social institutions.',
          duration: '10m read',
        },
      ],
      reviews: [
        {
          token: 'seed_student_lina_05',
          name: 'Lina A.',
          rating: 5,
          comment: 'Thought-provoking from the very first debate. The essay framework note saved me hours.',
        },
      ],
    },
    {
      code: 'ECON 210',
      title: 'Financial Markets & Economic Strategy',
      subtitle: 'Risk management, behavioral finance, valuation, and institutional design.',
      description:
        'An accessible overview of how financial markets shape modern economies, covering debt, equity, derivatives, central banking, and real-world case studies from global institutions.',
      category: 'Business & Economics',
      level: 'Beginner',
      platform: 'Coursera',
      instructor: 'Robert Shiller (Yale)',
      duration: '7 weeks',
      external_url: 'https://www.coursera.org/learn/financial-markets-global',
      cover_url: '/assets/covers/business.jpg',
      featured: 0,
      items: [
        {
          module_title: 'External Course',
          title: 'Open Yale Financial Markets on Coursera',
          item_type: 'link',
          url: 'https://www.coursera.org/learn/financial-markets-global',
          content_text: 'Audit all video modules for free on Coursera and return here to mark your progress.',
          duration: '33 hours',
        },
        {
          module_title: 'Key Concepts',
          title: 'Module Glossary: Risk, Return & Diversification',
          item_type: 'note',
          url: '',
          content_text:
            '• Present Value: Discounting expected future cash flows back to today using an appropriate rate.\n• Diversification: Combining imperfectly correlated assets reduces idiosyncratic portfolio volatility.\n• Moral Hazard: When one party takes greater risk because another party bears the cost.\n• Adverse Selection: Asymmetric information leading to lower-quality participants dominating a market.',
          duration: '9m read',
        },
      ],
      reviews: [
        {
          token: 'seed_student_youssef_06',
          name: 'Youssef R.',
          rating: 4,
          comment: 'Really clear real-world history behind financial institutions without unnecessary jargon.',
        },
      ],
    },
    {
      code: 'DATA 150',
      title: 'Data Analysis & Visual Communication',
      subtitle: 'Exploratory statistics, clean Python workflows, and trustworthy chart design.',
      description:
        'A hands-on course teaching students how to inspect messy real-world datasets, test hypotheses responsibly, and present findings clearly with well-crafted visualizations and written narratives.',
      category: 'Data & Design',
      level: 'Beginner',
      platform: 'freeCodeCamp',
      instructor: 'freeCodeCamp Curriculum Team',
      duration: '6 weeks',
      external_url: 'https://www.freecodecamp.org/learn/data-analysis-with-python/',
      cover_url: '/assets/covers/design.jpg',
      featured: 0,
      items: [
        {
          module_title: 'Track Overview',
          title: 'Data Analysis with Python Interactive Track',
          item_type: 'link',
          url: 'https://www.freecodecamp.org/learn/data-analysis-with-python/',
          content_text: 'Includes NumPy, Pandas, Matplotlib, Seaborn, and five portfolio projects.',
          duration: '6 weeks',
        },
        {
          module_title: 'Design Principles',
          title: 'Choosing the Right Chart for Your Argument',
          item_type: 'note',
          url: '',
          content_text:
            'Chart selection guide:\n\n• Comparing categories → Horizontal bar chart (always start the axis at zero).\n• Tracking change over time → Line chart with clearly labeled intervals.\n• Showing a distribution → Histogram or box plot (avoid hiding skewness behind averages).\n• Examining two numeric variables → Scatter plot with optional trend line.',
          duration: '7m read',
        },
      ],
      reviews: [
        {
          token: 'seed_student_hana_07',
          name: 'Hana E.',
          rating: 5,
          comment: 'Practical and easy to follow alongside my semester research project.',
        },
      ],
    },
  ];

  const tx = () => {
    for (const c of courses) {
      const res = insertCourse.run(
        c.code,
        c.title,
        c.subtitle,
        c.description,
        c.category,
        c.level,
        c.platform,
        c.instructor,
        c.duration,
        c.external_url,
        c.cover_url,
        c.featured
      );
      const courseId = Number(res.lastInsertRowid);
      c.items.forEach((item, idx) => {
        insertItem.run(
          courseId,
          item.module_title,
          item.title,
          item.item_type,
          item.url,
          item.content_text,
          item.duration,
          idx
        );
      });
      for (const r of c.reviews) {
        insertReview.run(courseId, r.token, r.name, r.rating, r.comment);
      }
    }
  };

  db.exec('BEGIN');
  try {
    tx();
    db.exec('COMMIT');
    return true;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = { seedDemoCourses };
