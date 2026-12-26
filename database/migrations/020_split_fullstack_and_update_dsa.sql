-- Migration 020: Split Full Stack Development into Full Stack MERN & Full Stack Python,
-- and update DSA with Python -> DSA with Python, Java & C (2 months).
-- Idempotent, preserves existing enquiries, enrollments, and story foreign keys.

-- 1) Expand domain check constraints additively to include 'mern-full-stack' and 'dsa'
DO $do$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_enquiries_interest_domain'
      AND pg_get_constraintdef(oid) NOT LIKE '%''mern-full-stack''%'
  ) THEN
    ALTER TABLE enquiries DROP CONSTRAINT chk_enquiries_interest_domain;
    ALTER TABLE enquiries ADD CONSTRAINT chk_enquiries_interest_domain
      CHECK (interest_domain IN (
        'full-stack',
        'mern-full-stack',
        'python-full-stack',
        'java-full-stack',
        'dsa',
        'web-development',
        'data-science',
        'data-engineering',
        'ai-ml',
        'ui-ux-design',
        'not-sure',
        'other'
      ));
  END IF;
END
$do$;

DO $do$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_program_enquiry_domain_key'
      AND pg_get_constraintdef(oid) NOT LIKE '%''mern-full-stack''%'
  ) THEN
    ALTER TABLE program_enquiry_domains DROP CONSTRAINT chk_program_enquiry_domain_key;
    ALTER TABLE program_enquiry_domains ADD CONSTRAINT chk_program_enquiry_domain_key
      CHECK (domain_key IN (
        'full-stack',
        'mern-full-stack',
        'python-full-stack',
        'java-full-stack',
        'dsa',
        'web-development',
        'data-science',
        'data-engineering',
        'ai-ml',
        'ui-ux-design'
      ));
  END IF;
END
$do$;

-- 2) Remove legacy single-course alias 'python-full-stack-development' (now handled by listing redirect)
DELETE FROM program_slug_aliases
WHERE old_slug = 'python-full-stack-development';

-- 3A) Update existing Full Stack row (10000000-0000-0000-0000-000000000001) -> Full Stack MERN (6 months)
UPDATE programs
SET
  slug = 'full-stack-mern',
  title = 'Full Stack MERN',
  subtitle = 'Design, build, test and deploy complete web applications with MongoDB, Express.js, React and Node.js.',
  category = 'Engineering',
  duration_weeks = 24,
  batch_mode = 'hybrid',
  schedule = 'Mon-Fri (Cohort Labs)',
  location = 'Chhatrapati Sambhajinagar (CSN)',
  card_image_url = '/images/courses/FullStackDev.png',
  meta_title = 'Full Stack MERN Cohort | InternAcademy',
  meta_description = 'Design, build, test and deploy complete web applications with MongoDB, Express.js, React and Node.js using JavaScript from front to back.',
  is_published = TRUE,
  updated_at = NOW()
WHERE id = '10000000-0000-0000-0000-000000000001'::uuid;

-- Replace MERN child tables cleanly
DELETE FROM curriculum_modules WHERE program_id = '10000000-0000-0000-0000-000000000001'::uuid;
DELETE FROM program_technologies WHERE program_id = '10000000-0000-0000-0000-000000000001'::uuid;
DELETE FROM program_projects WHERE program_id = '10000000-0000-0000-0000-000000000001'::uuid;
DELETE FROM program_summary_cards WHERE program_id = '10000000-0000-0000-0000-000000000001'::uuid;
DELETE FROM program_overview WHERE program_id = '10000000-0000-0000-0000-000000000001'::uuid;
DELETE FROM program_enquiry_domains WHERE program_id = '10000000-0000-0000-0000-000000000001'::uuid;

INSERT INTO program_overview (program_id, intro_text)
VALUES (
  '10000000-0000-0000-0000-000000000001'::uuid,
  '{"bold_intro":"Design, build, test and deploy complete web applications with MongoDB, Express.js, React and Node.js, using JavaScript from front to back.","paragraphs":["This 6-month (24-week) hybrid cohort takes you from HTML, CSS, JavaScript, and React fundamentals to Express.js REST APIs, MongoDB with Mongoose, JWT authentication, and Docker deployment.","Every month ends with a guided practical build pushed to GitHub with clear documentation and live demonstrations."],"master_points":["Build responsive web interfaces with HTML, CSS, modern JavaScript (ES6+), and React","Create scalable Node.js and Express.js REST APIs with middleware, validation, and JWT authentication","Model and query MongoDB collections with Mongoose schemas, indexes, and aggregation pipelines","Test, containerize with Docker basics, and deploy complete MERN applications including a Job Portal capstone"]}'
);

INSERT INTO program_summary_cards (program_id, label, value, icon, sort_order) VALUES
  ('10000000-0000-0000-0000-000000000001'::uuid, 'DURATION', '6 months (24 Weeks)', 'clock', 1),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'LEVEL', 'Beginner to Intermediate', 'users', 2),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'MODE', 'Hybrid (CSN & Live Online)', 'map-pin', 3),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'OUTCOME', 'Deployed Job Portal Capstone', 'award', 4),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'CAPABILITY', 'Build, test and deploy MERN full-stack apps', 'trending-up', 5),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'HOW WE TEACH', 'Live coding, guided practice & monthly GitHub projects', 'sparkles', 6),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'STACK', 'HTML, CSS, JavaScript, React, Node.js, Express.js, MongoDB, Mongoose, JWT, Git/GitHub, Docker basics', 'briefcase', 7);

INSERT INTO program_technologies (program_id, label, sort_order) VALUES
  ('10000000-0000-0000-0000-000000000001'::uuid, 'HTML', 1),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'CSS', 2),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'JavaScript', 3),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'React', 4),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Node.js', 5),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Express.js', 6),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'MongoDB', 7),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Mongoose', 8),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'JWT', 9),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Git/GitHub', 10),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Docker basics', 11);

INSERT INTO curriculum_modules (id, program_id, phase_label, title, objective, sort_order) VALUES
  ('11000000-0000-0000-0000-000000000101'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, 'MONTH 1', 'Web Foundations', 'Project: Frontend Exercise', 1),
  ('11000000-0000-0000-0000-000000000102'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, 'MONTH 2', 'JavaScript & React', 'Project: React Application', 2),
  ('11000000-0000-0000-0000-000000000103'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, 'MONTH 3', 'React Apps & Node.js', 'Project: API Integration', 3),
  ('11000000-0000-0000-0000-000000000104'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, 'MONTH 4', 'Express & MongoDB', 'Project: Database-Driven MERN App', 4),
  ('11000000-0000-0000-0000-000000000105'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, 'MONTH 5', 'Integration', 'Project: Industry-Style MERN App', 5),
  ('11000000-0000-0000-0000-000000000106'::uuid, '10000000-0000-0000-0000-000000000001'::uuid, 'MONTH 6', 'Testing & Deployment', 'Project: Deployed Job Portal Capstone', 6);

INSERT INTO curriculum_topics (module_id, topic, sort_order) VALUES
  ('11000000-0000-0000-0000-000000000101'::uuid, 'Browser, Server & HTTP, HTML structure, forms, and semantic elements', 1),
  ('11000000-0000-0000-0000-000000000101'::uuid, 'CSS fundamentals, responsive layouts, and responsive design', 2),
  ('11000000-0000-0000-0000-000000000101'::uuid, 'JavaScript basics: variables, functions, arrays, objects, and DOM', 3),
  ('11000000-0000-0000-0000-000000000101'::uuid, 'Version control workflows with Git and GitHub', 4),
  ('11000000-0000-0000-0000-000000000102'::uuid, 'Modern JavaScript: ES6+, modules, promises, and async/await', 1),
  ('11000000-0000-0000-0000-000000000102'::uuid, 'React fundamentals: setup, components, JSX, props, and state', 2),
  ('11000000-0000-0000-0000-000000000102'::uuid, 'Events, conditional rendering, lists, useState, and useEffect hooks', 3),
  ('11000000-0000-0000-0000-000000000103'::uuid, 'React Router, multi-page apps, forms, validation, and reusable components', 1),
  ('11000000-0000-0000-0000-000000000103'::uuid, 'API calls, loading states, and error handling', 2),
  ('11000000-0000-0000-0000-000000000103'::uuid, 'Node.js runtime, npm, modules, file system, events, and HTTP server', 3),
  ('11000000-0000-0000-0000-000000000104'::uuid, 'Express.js routing, middleware, REST API design, CRUD, validation, error handling, and JWT', 1),
  ('11000000-0000-0000-0000-000000000104'::uuid, 'MongoDB documents & collections, CRUD queries, Mongoose schemas, relationships, indexes, and aggregation', 2),
  ('11000000-0000-0000-0000-000000000105'::uuid, 'Frontend + Backend integration: authentication flow, protected routes, role-based access, and CORS', 1),
  ('11000000-0000-0000-0000-000000000105'::uuid, 'Production-style features: file uploads, backend validation, search, filtering, pagination, and env setup', 2),
  ('11000000-0000-0000-0000-000000000106'::uuid, 'API testing, frontend debugging, unit testing, integration testing, and performance organisation', 1),
  ('11000000-0000-0000-0000-000000000106'::uuid, 'Docker fundamentals, deploying frontend & backend, MongoDB Atlas, README, live demo, and interview prep', 2);

INSERT INTO program_projects (program_id, title, description, level, sort_order) VALUES
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Month 1: Frontend Exercise', 'Practical responsive web interface built with HTML, CSS, DOM scripting, and GitHub documentation.', 'beginner', 1),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Month 2: React Application', 'Interactive component-driven React UI with props, state, hooks, and async data flows.', 'beginner', 2),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Month 3: API Integration', 'Multi-page React app connected to Node.js endpoints with validation and error handling.', 'intermediate', 3),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Month 4: Database-Driven MERN App', 'Express REST API backed by MongoDB & Mongoose schemas, JWT auth, and aggregation.', 'intermediate', 4),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Month 5: Industry-Style MERN App', 'Full-stack MERN application featuring protected routes, role-based access, uploads, search, and pagination.', 'advanced', 5),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Month 6: Deployed Job Portal Capstone', 'Tested, Dockerized, and deployed full-stack Job Portal capstone with GitHub README and live demo.', 'advanced', 6);

INSERT INTO program_enquiry_domains (program_id, domain_key) VALUES
  ('10000000-0000-0000-0000-000000000001'::uuid, 'mern-full-stack'),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'full-stack'),
  ('10000000-0000-0000-0000-000000000001'::uuid, 'web-development')
ON CONFLICT (program_id, domain_key) DO NOTHING;

-- Update MERN FAQ cleanly (keep original FAQ id attached to Full Stack Python and add dedicated MERN FAQ)
INSERT INTO global_faqs (id, question, answer)
VALUES (
  'b71c8a9e-4c4b-4c5c-9a61-000000000020'::uuid,
  'What will I build in Full Stack MERN?',
  'Across 6 months you build 6 monthly GitHub projects culminating in an industry-style MERN app and a tested, Dockerized Job Portal capstone using MongoDB, Express.js, React, and Node.js.'
)
ON CONFLICT (id) DO UPDATE SET
  question = EXCLUDED.question,
  answer = EXCLUDED.answer;

DELETE FROM program_faq_assignments
WHERE program_id = '10000000-0000-0000-0000-000000000001'::uuid
  AND faq_id = 'f58d3935-1f47-4396-bd4e-6c5cab8738f2'::uuid;

INSERT INTO program_faq_assignments (program_id, faq_id, sort_order)
SELECT '10000000-0000-0000-0000-000000000001'::uuid, 'b71c8a9e-4c4b-4c5c-9a61-000000000020'::uuid, 10
WHERE NOT EXISTS (
  SELECT 1 FROM program_faq_assignments
  WHERE program_id = '10000000-0000-0000-0000-000000000001'::uuid
    AND faq_id = 'b71c8a9e-4c4b-4c5c-9a61-000000000020'::uuid
);

-- 3B) Upsert new course: Full Stack Python (40000000-0000-0000-0000-000000000004, 6 months)
INSERT INTO programs (
  id, slug, title, subtitle, category, duration_weeks, batch_mode, schedule, location,
  base_price, discounted_price, is_popular, is_published, card_image_url, syllabus_source,
  meta_title, meta_description
)
VALUES (
  '40000000-0000-0000-0000-000000000004'::uuid,
  'full-stack-python',
  'Full Stack Python',
  'Build and deploy web applications with Django, Flask and FastAPI on the backend, and HTML, Tailwind CSS, JavaScript and React on the frontend.',
  'Engineering',
  24,
  'hybrid',
  'Mon-Fri (Cohort Labs)',
  'Chhatrapati Sambhajinagar (CSN)',
  0,
  0,
  FALSE,
  TRUE,
  NULL,
  'none',
  'Full Stack Python Cohort | InternAcademy',
  'Build and deploy web applications with Django, Flask and FastAPI on the backend, and HTML, Tailwind CSS, JavaScript and React on the frontend.'
)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  category = EXCLUDED.category,
  duration_weeks = EXCLUDED.duration_weeks,
  batch_mode = EXCLUDED.batch_mode,
  schedule = EXCLUDED.schedule,
  location = EXCLUDED.location,
  is_published = TRUE,
  meta_title = EXCLUDED.meta_title,
  meta_description = EXCLUDED.meta_description,
  updated_at = NOW();

DELETE FROM curriculum_modules WHERE program_id = '40000000-0000-0000-0000-000000000004'::uuid;
DELETE FROM program_technologies WHERE program_id = '40000000-0000-0000-0000-000000000004'::uuid;
DELETE FROM program_projects WHERE program_id = '40000000-0000-0000-0000-000000000004'::uuid;
DELETE FROM program_summary_cards WHERE program_id = '40000000-0000-0000-0000-000000000004'::uuid;
DELETE FROM program_overview WHERE program_id = '40000000-0000-0000-0000-000000000004'::uuid;
DELETE FROM program_enquiry_domains WHERE program_id = '40000000-0000-0000-0000-000000000004'::uuid;

INSERT INTO program_overview (program_id, intro_text)
VALUES (
  '40000000-0000-0000-0000-000000000004'::uuid,
  '{"bold_intro":"Build and deploy web applications with Django, Flask and FastAPI on the backend, and HTML, Tailwind CSS, JavaScript and React on the frontend.","paragraphs":["This 6-month (24-week) hybrid cohort builds your foundation across responsive Tailwind CSS interfaces, React, Flask, Django with PostgreSQL, and async FastAPI services.","Every month ends with a guided practical project published to GitHub with clear setup steps and demonstrations."],"master_points":["Craft responsive websites and React applications styled cleanly with Tailwind CSS","Build lightweight Flask apps and full-featured Django + DRF backends with PostgreSQL","Design modern async FastAPI APIs with Pydantic validation and JWT authentication","Test, Dockerize, and deploy complete React + Python full-stack applications"]}'
);

INSERT INTO program_summary_cards (program_id, label, value, icon, sort_order) VALUES
  ('40000000-0000-0000-0000-000000000004'::uuid, 'DURATION', '6 months (24 Weeks)', 'clock', 1),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'LEVEL', 'Beginner to Intermediate', 'users', 2),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'MODE', 'Hybrid (CSN & Live Online)', 'map-pin', 3),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'OUTCOME', 'Deployed Job Portal Capstone', 'award', 4),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'CAPABILITY', 'Build React + Flask, Django & FastAPI apps', 'trending-up', 5),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'HOW WE TEACH', 'Live coding, guided practice & monthly GitHub projects', 'sparkles', 6),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'STACK', 'HTML, CSS, Tailwind CSS, JavaScript, React, Python, Flask, Django, FastAPI, PostgreSQL, Git/GitHub, Docker basics', 'briefcase', 7);

INSERT INTO program_technologies (program_id, label, sort_order) VALUES
  ('40000000-0000-0000-0000-000000000004'::uuid, 'HTML', 1),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'CSS', 2),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Tailwind CSS', 3),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'JavaScript', 4),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'React', 5),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Python', 6),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Flask', 7),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Django', 8),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'FastAPI', 9),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'PostgreSQL', 10),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Git/GitHub', 11),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Docker basics', 12);

INSERT INTO curriculum_modules (id, program_id, phase_label, title, objective, sort_order) VALUES
  ('41000000-0000-0000-0000-000000000101'::uuid, '40000000-0000-0000-0000-000000000004'::uuid, 'MONTH 1', 'Web Foundations', 'Project: Responsive Tailwind Website', 1),
  ('41000000-0000-0000-0000-000000000102'::uuid, '40000000-0000-0000-0000-000000000004'::uuid, 'MONTH 2', 'JavaScript & React', 'Project: React App with Tailwind', 2),
  ('41000000-0000-0000-0000-000000000103'::uuid, '40000000-0000-0000-0000-000000000004'::uuid, 'MONTH 3', 'Python & Flask', 'Project: Flask Web App', 3),
  ('41000000-0000-0000-0000-000000000104'::uuid, '40000000-0000-0000-0000-000000000004'::uuid, 'MONTH 4', 'Django & Databases', 'Project: Django App', 4),
  ('41000000-0000-0000-0000-000000000105'::uuid, '40000000-0000-0000-0000-000000000004'::uuid, 'MONTH 5', 'FastAPI & React', 'Project: React + FastAPI App', 5),
  ('41000000-0000-0000-0000-000000000106'::uuid, '40000000-0000-0000-0000-000000000004'::uuid, 'MONTH 6', 'Testing & Deployment', 'Project: Deployed Job Portal Capstone', 6);

INSERT INTO curriculum_topics (module_id, topic, sort_order) VALUES
  ('41000000-0000-0000-0000-000000000101'::uuid, 'HTTP basics, HTML forms, semantic elements, CSS Flexbox & Grid, and Tailwind CSS utilities', 1),
  ('41000000-0000-0000-0000-000000000101'::uuid, 'JavaScript basics: variables, functions, arrays, objects, DOM, Git, and GitHub', 2),
  ('41000000-0000-0000-0000-000000000102'::uuid, 'Modern JavaScript: ES6+, modules, promises, and async/await', 1),
  ('41000000-0000-0000-0000-000000000102'::uuid, 'React components, JSX, props, state, events, lists, useState, useEffect, and React Router', 2),
  ('41000000-0000-0000-0000-000000000103'::uuid, 'Python for web: fundamentals, functions, OOP, modules, exceptions, and virtual environments', 1),
  ('41000000-0000-0000-0000-000000000103'::uuid, 'Flask routing, Jinja templates, forms, REST endpoints, blueprints, and SQLAlchemy', 2),
  ('41000000-0000-0000-0000-000000000104'::uuid, 'Django projects & apps, URLs & views, templates, models & ORM, admin, auth, and Django REST Framework', 1),
  ('41000000-0000-0000-0000-000000000104'::uuid, 'PostgreSQL tables, relationships, SQL queries, CRUD, and database migrations', 2),
  ('41000000-0000-0000-0000-000000000105'::uuid, 'FastAPI routes, Pydantic models, validation, error handling, async endpoints, OpenAPI docs, and JWT', 1),
  ('41000000-0000-0000-0000-000000000105'::uuid, 'React integration: API calls, protected routes, role-based access, file uploads, search, pagination, and CORS', 2),
  ('41000000-0000-0000-0000-000000000106'::uuid, 'API testing, unit testing, integration testing, debugging, and code organisation', 1),
  ('41000000-0000-0000-0000-000000000106'::uuid, 'Docker fundamentals, environment variables, frontend/backend/database deployment, README, and interview prep', 2);

INSERT INTO program_projects (program_id, title, description, level, sort_order) VALUES
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Month 1: Responsive Tailwind Website', 'Responsive multi-section website crafted with semantic HTML, Tailwind CSS utilities, and GitHub docs.', 'beginner', 1),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Month 2: React App with Tailwind', 'Component-based React UI styled with Tailwind CSS, hooks, and React Router navigation.', 'beginner', 2),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Month 3: Flask Web App', 'Python web application built with Flask blueprints, Jinja templates, REST endpoints, and SQLAlchemy.', 'intermediate', 3),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Month 4: Django App', 'Database-driven Django and Django REST Framework application backed by PostgreSQL.', 'intermediate', 4),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Month 5: React + FastAPI App', 'Full-stack React and async FastAPI application with JWT auth, uploads, search, and pagination.', 'advanced', 5),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'Month 6: Deployed Job Portal Capstone', 'Tested, Dockerized, and deployed Python full-stack Job Portal capstone with GitHub README and live demo.', 'advanced', 6);

INSERT INTO program_enquiry_domains (program_id, domain_key) VALUES
  ('40000000-0000-0000-0000-000000000004'::uuid, 'python-full-stack'),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'full-stack'),
  ('40000000-0000-0000-0000-000000000004'::uuid, 'web-development')
ON CONFLICT (program_id, domain_key) DO NOTHING;

-- Attach shared FAQs + FastAPI/Python FAQ cleanly to Full Stack Python
UPDATE global_faqs
SET
  question = 'Why does Full Stack Python cover Flask, Django, and FastAPI alongside React?',
  answer = 'React handles interactive frontends while learning Flask, Django, and FastAPI equips you across lightweight Python apps, ORM-backed enterprise backends with PostgreSQL, and modern async APIs.'
WHERE id = 'f58d3935-1f47-4396-bd4e-6c5cab8738f2'::uuid;

INSERT INTO program_faq_assignments (program_id, faq_id, sort_order)
SELECT '40000000-0000-0000-0000-000000000004'::uuid, faq_id, sort_order
FROM (VALUES
  ('46b2933d-bc16-4367-8a19-4154728e1dd5'::uuid, 1),
  ('11ed7d6b-baf0-4e75-af5a-10c96421a114'::uuid, 1),
  ('33cf0f80-50de-4518-958a-6d5aedb84e4f'::uuid, 1),
  ('db878200-44aa-497f-bb42-f6daefe3fb58'::uuid, 1),
  ('f58d3935-1f47-4396-bd4e-6c5cab8738f2'::uuid, 10)
) AS v(faq_id, sort_order)
WHERE EXISTS (SELECT 1 FROM global_faqs g WHERE g.id = v.faq_id)
  AND NOT EXISTS (
    SELECT 1 FROM program_faq_assignments a
    WHERE a.program_id = '40000000-0000-0000-0000-000000000004'::uuid
      AND a.faq_id = v.faq_id
  );

-- 4) Task 2: Update DSA with Python (cbd0230f-322c-43b6-8ab7-64d438eaf7a4) -> DSA with Python, Java & C (2 months / 8 weeks)
UPDATE programs
SET
  slug = 'dsa-with-python-java-c',
  title = 'DSA with Python, Java & C',
  subtitle = 'Build problem-solving ability in Python, Java and C for coding assessments and technical interviews.',
  category = 'Engineering',
  duration_weeks = 8,
  batch_mode = 'hybrid',
  meta_title = 'DSA with Python, Java & C | InternAcademy',
  meta_description = 'Build problem-solving ability in Python, Java and C for coding assessments and technical interviews.',
  is_published = TRUE,
  updated_at = NOW()
WHERE id = 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid;

INSERT INTO program_slug_aliases (old_slug, program_id)
SELECT 'dsa-with-python', id
FROM programs
WHERE id = 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid
ON CONFLICT (old_slug) DO NOTHING;

DELETE FROM curriculum_modules WHERE program_id = 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid;
DELETE FROM program_technologies WHERE program_id = 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid;
DELETE FROM program_projects WHERE program_id = 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid;
DELETE FROM program_summary_cards WHERE program_id = 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid;
DELETE FROM program_overview WHERE program_id = 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid;
DELETE FROM program_enquiry_domains WHERE program_id = 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid;

INSERT INTO program_overview (program_id, intro_text)
VALUES (
  'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid,
  '{"bold_intro":"Build problem-solving ability in Python, Java and C for coding assessments and technical interviews.","paragraphs":["A focused 2-month (8-week) hybrid programme covering core data structures, algorithms, and timed interview practice across Python, Java, and C.","Every week combines topic-wise live problems, weekly contests, and GitHub solution tracking with no separate projects."],"master_points":["Master Python, Java, and C syntax alongside pointers, memory, and time/space complexity","Practice arrays, strings, searching, sorting, hashing, two pointers, sliding window, and prefix sums","Implement recursion, backtracking, linked lists, stacks, queues, trees, BSTs, heaps, and graphs","Build confidence for technical interviews through greedy, dynamic programming, timed assessments, and mocks"]}'
);

INSERT INTO program_summary_cards (program_id, label, value, icon, sort_order) VALUES
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'DURATION', '2 months (8 Weeks)', 'clock', 1),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'LEVEL', 'Beginner to Intermediate', 'users', 2),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'MODE', 'Hybrid (CSN & Live Online)', 'map-pin', 3),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'OUTCOME', 'Problem-solving repository and interview assessments', 'award', 4),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'CAPABILITY', 'Solve coding assessments & technical interview problems in Python, Java and C', 'trending-up', 5),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'HOW WE TEACH', 'Weekly problems and contests in Python, Java and C (no separate projects)', 'sparkles', 6),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'STACK', 'Python, Java, C, LeetCode, HackerRank, CodeChef, Codeforces, Git/GitHub', 'briefcase', 7);

INSERT INTO program_technologies (program_id, label, sort_order) VALUES
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'Python', 1),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'Java', 2),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'C', 3),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'LeetCode', 4),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'HackerRank', 5),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'CodeChef', 6),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'Codeforces', 7),
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'Git/GitHub', 8);

INSERT INTO curriculum_modules (id, program_id, phase_label, title, objective, sort_order) VALUES
  ('51000000-0000-0000-0000-000000000101'::uuid, 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'WEEK 1', 'Language Basics & Complexity', 'Focus: Python, Java, C syntax, pointers, and complexity analysis', 1),
  ('51000000-0000-0000-0000-000000000102'::uuid, 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'WEEK 2', 'Arrays, Strings, Searching & Sorting', 'Focus: Core linear arrays, strings, linear/binary search, and sorting', 2),
  ('51000000-0000-0000-0000-000000000103'::uuid, 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'WEEK 3', 'Hashing & Common Patterns', 'Focus: HashMaps/sets, two pointers, sliding window, and prefix sums', 3),
  ('51000000-0000-0000-0000-000000000104'::uuid, 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'WEEK 4', 'Recursion, Backtracking & Linear Structures', 'Focus: Recursion, backtracking, linked lists, stacks, and queues', 4),
  ('51000000-0000-0000-0000-000000000105'::uuid, 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'WEEK 5', 'Trees, BST & Heaps', 'Focus: Binary trees, traversals, BSTs, heaps, and priority queues', 5),
  ('51000000-0000-0000-0000-000000000106'::uuid, 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'WEEK 6', 'Graphs', 'Focus: Graph representation, BFS, DFS, and shortest paths', 6),
  ('51000000-0000-0000-0000-000000000107'::uuid, 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'WEEK 7', 'Greedy & Dynamic Programming', 'Focus: Greedy strategies, DP fundamentals, and common DP patterns', 7),
  ('51000000-0000-0000-0000-000000000108'::uuid, 'cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'WEEK 8', 'Interview Preparation', 'Focus: Mixed problems, timed assessments, mock interviews, and revision', 8);

INSERT INTO curriculum_topics (module_id, topic, sort_order) VALUES
  ('51000000-0000-0000-0000-000000000101'::uuid, 'Python syntax, Java syntax, and C syntax fundamentals', 1),
  ('51000000-0000-0000-0000-000000000101'::uuid, 'Pointers and memory basics in C', 2),
  ('51000000-0000-0000-0000-000000000101'::uuid, 'Problem-solving approach and time & space complexity analysis', 3),
  ('51000000-0000-0000-0000-000000000102'::uuid, 'Arrays and strings core problems', 1),
  ('51000000-0000-0000-0000-000000000102'::uuid, 'Linear search and binary search patterns', 2),
  ('51000000-0000-0000-0000-000000000102'::uuid, 'Basic sorting algorithms and built-in sorting', 3),
  ('51000000-0000-0000-0000-000000000103'::uuid, 'Dictionary/HashMap, sets, and hashing in C', 1),
  ('51000000-0000-0000-0000-000000000103'::uuid, 'Two pointers, sliding window, and prefix sums', 2),
  ('51000000-0000-0000-0000-000000000104'::uuid, 'Recursion and backtracking fundamentals', 1),
  ('51000000-0000-0000-0000-000000000104'::uuid, 'Singly and doubly linked lists', 2),
  ('51000000-0000-0000-0000-000000000104'::uuid, 'Stacks and queues with interview problems', 3),
  ('51000000-0000-0000-0000-000000000105'::uuid, 'Binary trees, tree traversals, and Binary Search Trees (BST)', 1),
  ('51000000-0000-0000-0000-000000000105'::uuid, 'Heaps and priority queues', 2),
  ('51000000-0000-0000-0000-000000000106'::uuid, 'Graph representation, BFS, and DFS', 1),
  ('51000000-0000-0000-0000-000000000106'::uuid, 'Shortest-path fundamentals and network traversal problems', 2),
  ('51000000-0000-0000-0000-000000000107'::uuid, 'Greedy algorithms and problem patterns', 1),
  ('51000000-0000-0000-0000-000000000107'::uuid, 'Dynamic programming fundamentals and common DP patterns', 2),
  ('51000000-0000-0000-0000-000000000108'::uuid, 'Mixed problem sets across LeetCode, HackerRank, CodeChef, and Codeforces', 1),
  ('51000000-0000-0000-0000-000000000108'::uuid, 'Timed coding assessments, mock interviews, and final revision', 2);

INSERT INTO program_enquiry_domains (program_id, domain_key) VALUES
  ('cbd0230f-322c-43b6-8ab7-64d438eaf7a4'::uuid, 'dsa')
ON CONFLICT (program_id, domain_key) DO NOTHING;

UPDATE global_faqs
SET
  question = 'Do I need prior competitive programming experience for DSA with Python, Java & C?',
  answer = 'No prior competitive programming experience is needed. Week 1 introduces Python, Java, and C syntax, pointers, and complexity before building up to trees, graphs, dynamic programming, timed assessments, and mock interviews across 8 weeks.'
WHERE id = 'a6f6cfde-6dae-4f14-aac3-60ee930fd24a'::uuid;

-- 5) Update links inside existing published blog_posts without touching notification_sent_at
UPDATE blog_posts
SET
  content = REPLACE(
    REPLACE(content, '(/courses/full-stack-development)', '(/courses?track=full-stack)'),
    '(/courses/dsa-with-python)',
    '(/courses/dsa-with-python-java-c)'
  ),
  updated_at = NOW()
WHERE content LIKE '%/courses/full-stack-development%'
   OR content LIKE '%/courses/dsa-with-python%';
