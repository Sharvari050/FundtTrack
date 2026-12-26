-- ============================================================
-- FundtTrack - DEMONSTRATION DATA
-- Everything here is fictional. "Verified" only means that a demo
-- administrator account marked the record; nothing has been audited.
-- Run once, on an empty database (after database.sql).
-- ============================================================
USE fundttrack_db;
START TRANSACTION;

-- The password hash '!' can never match, so this account is locked until
-- you run "npm run admin:password" (npm run db:setup does it for you).
INSERT INTO users (id, full_name, email, password_hash, role) VALUES
(1, 'Portal Administrator', 'admin@fundttrack.local', '!', 'admin');

INSERT INTO departments (id, code, name, head_name, description) VALUES
(1, 'CSE', 'Computer Science & Engineering', 'Dr. Ananya Rao', 'Teaching and research in computing, artificial intelligence and networks.'),
(2, 'MECH', 'Mechanical Engineering', 'Dr. Vikram Shetty', 'Manufacturing, design and automotive engineering.'),
(3, 'LIB', 'Central Library', 'Ms. Kavita Menon', 'Books, journals, digital resources and study spaces.'),
(4, 'SWF', 'Student Welfare', 'Dr. Imran Qureshi', 'Student health, sports, culture and support services.'),
(5, 'INFRA', 'Infrastructure & Facilities', 'Mr. Suresh Patil', 'Buildings, hostels, power and campus maintenance.'),
(6, 'RND', 'Research & Development', 'Dr. Leela Nair', 'Funded research projects and innovation support.');

INSERT INTO fund_allocations (department_id, financial_year, source, amount, allocated_on, notes) VALUES
(1, '2026-27', 'State Government Grant',      7000000, '2026-04-02', 'Annual capital grant'),
(1, '2026-27', 'Industry Partnership Fund',   3000000, '2026-06-01', 'Support for the AI laboratory'),
(2, '2026-27', 'State Government Grant',      8000000, '2026-04-02', 'Annual capital grant'),
(3, '2026-27', 'Student Fee Fund',            4000000, '2026-04-05', NULL),
(4, '2026-27', 'Student Fee Fund',            3000000, '2026-04-05', NULL),
(5, '2026-27', 'State Government Grant',     12000000, '2026-04-02', 'Buildings and maintenance'),
(5, '2026-27', 'Green Campus Grant',          5000000, '2026-04-10', 'Renewable energy only'),
(6, '2026-27', 'National Research Grant',     6000000, '2026-04-15', 'Sponsored research');

INSERT INTO projects (id, project_code, department_id, name, description, approved_budget, status, start_date, end_date) VALUES
(1,  'PRJ-00001', 1, 'AI & Data Science Laboratory', 'GPU workstations and software for a 60-seat teaching laboratory.', 5200000, 'active',    '2026-04-10', '2027-03-15'),
(2,  'PRJ-00002', 1, 'Campus Network Upgrade',       'Fibre backbone and Wi-Fi 6 coverage for academic blocks.',        3800000, 'active',    '2026-04-25', '2027-01-31'),
(3,  'PRJ-00003', 2, 'CNC Workshop Modernisation',   'Replacement of ageing machines with CNC equipment.',              4600000, 'active',    '2026-05-01', '2027-03-31'),
(4,  'PRJ-00004', 2, 'Electric Vehicle Prototype',   'Student-built electric vehicle for national competitions.',       2400000, 'active',    '2026-06-15', '2027-03-31'),
(5,  'PRJ-00005', 3, 'Digital Library Expansion',    'E-journal subscriptions and a digital repository.',               1800000, 'completed', '2026-04-15', '2026-10-31'),
(6,  'PRJ-00006', 3, 'Reading Hall Renovation',      'New seating, lighting and accessible study desks.',               1600000, 'active',    '2026-06-10', '2027-01-15'),
(7,  'PRJ-00007', 4, 'Health Centre Equipment',      'Diagnostic equipment and an emergency care room.',                1400000, 'active',    '2026-05-20', '2027-02-28'),
(8,  'PRJ-00008', 4, 'Annual Sports & Cultural Meet','Inter-college sports and cultural festival.',                     1200000, 'completed', '2026-08-01', '2026-11-15'),
(9,  'PRJ-00009', 5, 'Rooftop Solar Installation',   '180 kW rooftop solar plant across four buildings.',               8500000, 'active',    '2026-05-05', '2027-02-28'),
(10, 'PRJ-00010', 5, 'Hostel Block C Renovation',    'Plumbing, wiring and room repairs for 240 residents.',            7200000, 'active',    '2026-04-08', '2027-03-31'),
(11, 'PRJ-00011', 6, 'River Water Quality Study',    'Two-year field study with low-cost water sensors.',               3200000, 'active',    '2026-05-15', '2028-05-14'),
(12, 'PRJ-00012', 6, 'Student Innovation Incubator', 'Seed support and workspace for student start-ups.',               2200000, 'planned',   '2027-01-15', NULL);

INSERT INTO vendors (id, vendor_code, name, category, contact_person, email, phone, address) VALUES
(1,  'VEN-00001', 'Nimbus Compute Systems',       'IT Hardware',          'Rohit Desai',    'sales@nimbus.example',     '000-555-0101', 'Demo Tech Park, Pune'),
(2,  'VEN-00002', 'Lekhani Software Solutions',   'Software & Licences',  'Priya Iyer',     'hello@lekhani.example',    '000-555-0102', 'Demo Business Centre, Bengaluru'),
(3,  'VEN-00003', 'FibreLink Networks',           'Networking',           'Arjun Kulkarni', 'contact@fibrelink.example','000-555-0103', 'Demo Industrial Estate, Nashik'),
(4,  'VEN-00004', 'Precision Machine Tools',      'Workshop Machinery',   'Harpreet Singh', 'orders@pmt.example',       '000-555-0104', 'Demo Engineering Zone, Rajkot'),
(5,  'VEN-00005', 'SuryaVolt Energy',             'Energy & Electrical',  'Meera Joshi',    'info@suryavolt.example',   '000-555-0105', 'Demo Green Park, Ahmedabad'),
(6,  'VEN-00006', 'Granthalaya Digital Media',    'Books & E-Resources',  'Nikhil Bose',    'support@granth.example',   '000-555-0106', 'Demo College Road, Kolkata'),
(7,  'VEN-00007', 'Sthapatya Builders',           'Civil Construction',   'Ramesh Pawar',   'projects@sthapatya.example','000-555-0107','Demo Market Yard, Pune'),
(8,  'VEN-00008', 'Aarambh Interiors & Supplies', 'Furniture & Supplies', 'Sana Shaikh',    'care@aarambh.example',     '000-555-0108', 'Demo Main Street, Mumbai'),
(9,  'VEN-00009', 'MediLab Instruments',          'Medical & Laboratory', 'Dr. Kiran Shah', 'sales@medilab.example',    '000-555-0109', 'Demo Science Park, Hyderabad'),
(10, 'VEN-00010', 'Utsav Event Services',         'Event Management',     'Tanvi More',     'book@utsav.example',       '000-555-0110', 'Demo Lake View, Pune');

INSERT INTO transactions
(id, transaction_code, transaction_date, project_id, vendor_id, amount, description, utilization_note, payment_status, verification_status, created_by) VALUES
(1,  'TXN-2026-00001', '2026-04-16', 10, 7, 1600000, 'Plumbing replacement, floors 1 and 2',    'Pipes replaced in 80 rooms',               'paid', 'verified', 1),
(2,  'TXN-2026-00002', '2026-04-20', 1,  1, 1450000, 'GPU workstations, first batch',           '20 workstations installed',                'paid', 'verified', 1),
(3,  'TXN-2026-00003', '2026-04-28', 5,  6, 750000,  'Annual e-journal subscription',           'Access to 1,200 journals enabled',         'paid', 'verified', 1),
(4,  'TXN-2026-00004', '2026-05-08', 2,  3, 1250000, 'Fibre backbone cabling',                  '6 km of fibre laid between blocks',        'paid', 'verified', 1),
(5,  'TXN-2026-00005', '2026-05-15', 9,  5, 3200000, 'Solar panels, phase 1',                   '90 kW of panels delivered',                'paid', 'verified', 1),
(6,  'TXN-2026-00006', '2026-05-22', 3,  4, 1850000, 'CNC milling machine',                     'One machine installed and tested',         'paid', 'verified', 1),
(7,  'TXN-2026-00007', '2026-05-29', 11, 9, 880000,  'Water sampling and sensor kits',          '24 field kits delivered',                  'paid', 'verified', 1),
(8,  'TXN-2026-00008', '2026-06-04', 7,  9, 620000,  'ECG and patient monitoring equipment',    'Equipment in use at the health centre',    'paid', 'verified', 1),
(9,  'TXN-2026-00009', '2026-06-12', 1,  1, 980000,  'GPU workstations, second batch',          '14 workstations installed',                'paid', 'verified', 1),
(10, 'TXN-2026-00010', '2026-06-25', 6,  7, 540000,  'Flooring and electrical work',            'Main hall flooring completed',             'paid', 'verified', 1),
(11, 'TXN-2026-00011', '2026-06-30', 10, 7, 1350000, 'Electrical rewiring, all floors',         'Rewiring completed on 4 floors',           'paid', 'verified', 1),
(12, 'TXN-2026-00012', '2026-07-03', 4,  4, 480000,  'Chassis fabrication and machining',       'Prototype chassis completed',              'paid', 'verified', 1),
(13, 'TXN-2026-00013', '2026-07-09', 11, 9, 340000,  'Laboratory testing consumables',          'Six months of supplies received',          'paid', 'verified', 1),
(14, 'TXN-2026-00014', '2026-07-16', 2,  3, 1120000, 'Wi-Fi 6 access points',                   '110 access points installed',              'paid', 'verified', 1),
(15, 'TXN-2026-00015', '2026-07-21', 5,  6, 600000,  'E-book collection purchase',              '3,400 titles added to the catalogue',      'paid', 'verified', 1),
(16, 'TXN-2026-00016', '2026-07-28', 9,  5, 2150000, 'Solar panels, phase 2',                   'Remaining 90 kW of panels delivered',      'paid', 'verified', 1),
(17, 'TXN-2026-00017', '2026-08-05', 1,  2, 620000,  'Data science software licences',          '60 one-year licences activated',           'paid', 'verified', 1),
(18, 'TXN-2026-00018', '2026-08-11', 10, 8, 870000,  'Beds, desks and storage units',           '120 rooms furnished',                      'paid', 'verified', 1),
(19, 'TXN-2026-00019', '2026-08-14', 8,  10, 460000, 'Festival venue and stage booking',        'Venue reserved for three days',            'paid', 'verified', 1),
(20, 'TXN-2026-00020', '2026-08-19', 3,  4, 760000,  'CNC lathe attachment and tooling',        'Tooling set commissioned',                 'paid', 'verified', 1),
(21, 'TXN-2026-00021', '2026-08-28', 6,  8, 385000,  'Study desks and seating',                 '140 seats installed',                      'paid', 'verified', 1),
(22, 'TXN-2026-00022', '2026-09-09', 2,  2, 640000,  'Network monitoring software',             'Monitoring active on all switches',        'paid', 'verified', 1),
(23, 'TXN-2026-00023', '2026-09-15', 7,  9, 310000,  'Emergency care room equipment',           'Room equipped and open to students',       'paid', 'verified', 1),
(24, 'TXN-2026-00024', '2026-09-18', 11, 1, 265000,  'Data collection server',                  'Server receiving live sensor data',        'paid', 'verified', 1),
(25, 'TXN-2026-00025', '2026-09-23', 4,  5, 365000,  'Battery pack and controller',             'Battery fitted to the prototype',          'paid', 'verified', 1),
(26, 'TXN-2026-00026', '2026-09-30', 9,  5, 1150000, 'Inverters and grid connection',           'Two buildings connected to the grid',      'paid', 'verified', 1),
(27, 'TXN-2026-00027', '2026-10-05', 8,  10, 380000, 'Sound, lighting and event staff',         'Three-day event delivered',                'paid', 'verified', 1),
(28, 'TXN-2026-00028', '2026-10-08', 5,  2, 450000,  'Digital repository platform',             'Repository open to all students',          'paid', 'verified', 1),
(29, 'TXN-2026-00029', '2026-10-14', 1,  2, 540000,  'Lab management and storage software',     'Shared storage available to all batches',  'paid', 'verified', 1),
(30, 'TXN-2026-00030', '2026-10-19', 10, 7, 640000,  'Painting and waterproofing',              'Terrace and three floors completed',       'paid', 'verified', 1),
(31, 'TXN-2026-00031', '2026-10-22', 8,  8, 265000,  'Sports kits and trophies',                'Kits given to 22 teams',                   'paid', 'pending',  1),
(32, 'TXN-2026-00032', '2026-10-30', 6,  7, 220000,  'Accessible ramp and lighting',            'Ramp completed',                           'paid', 'verified', 1),
(33, 'TXN-2026-00033', '2026-11-06', 3,  4, 325000,  'Operator training and safety guards',     '12 staff members trained',                 'paid', 'pending',  1),
(34, 'TXN-2026-00034', '2026-11-12', 8,  10, 145000, 'Additional event-day services',           'Extra seating and generators supplied',    'paid', 'pending',  1),
(35, 'TXN-2026-00035', '2026-11-18', 2,  3, 290000,  'Network switches for the library block',  'Switches installed',                       'paid', 'pending',  1),
(36, 'TXN-2026-00036', '2026-11-25', 7,  9, 145000,  'Portable X-ray accessories',              NULL,                                       'failed', 'rejected', 1),
(37, 'TXN-2026-00037', '2026-11-27', 11, 9, 420000,  'Advanced sensor probes',                  NULL,                                       'paid', 'rejected', 1),
(38, 'TXN-2026-00038', '2026-12-02', 10, 3, 210000,  'Hostel network cabling',                  NULL,                                       'pending', 'pending', 1),
(39, 'TXN-2026-00039', '2026-12-04', 4,  5, 290000,  'Motor and drive assembly',                NULL,                                       'pending', 'pending', 1),
(40, 'TXN-2026-00040', '2026-12-10', 1,  1, 410000,  'Networking and backup power for the lab', NULL,                                       'pending', 'pending', 1),
(41, 'TXN-2026-00041', '2026-12-15', 9,  7, 480000,  'Roof strengthening for solar mounts',     'Work completed on two roofs',              'paid', 'pending',  1);

-- History rows for every record that is no longer pending.
INSERT INTO verification_records (transaction_id, previous_status, new_status, remarks, verified_by, created_at)
SELECT id, 'pending', verification_status,
       CASE id
         WHEN 36 THEN 'Demo record: payment failed and the quotation had expired.'
         WHEN 37 THEN 'Demo record: invoice quantity does not match the delivery note.'
         ELSE 'Demo record: invoice matched to the purchase order.'
       END,
       1, TIMESTAMP(DATE_ADD(transaction_date, INTERVAL 5 DAY), '11:00:00')
FROM transactions WHERE verification_status <> 'pending' ORDER BY id;

INSERT INTO feedback (reference_code, name, email, type, transaction_id, subject, message, status, admin_response, created_at) VALUES
('FB-DEMO0001', 'Demo Parent',  NULL, 'questionable_transaction', 37, 'Sensor probe quantity', 'The amount looks high for the number of probes mentioned. Could this be checked?', 'under_review', 'We have asked the department for the delivery note.', '2026-12-05 10:15:00'),
('FB-DEMO0002', 'Demo Student', NULL, 'suggestion', NULL, 'Show photos of completed work', 'Photographs of finished projects would help students see the results.', 'submitted', NULL, '2026-12-12 16:40:00'),
('FB-DEMO0003', NULL,           NULL, 'feedback',   NULL, 'Easy to follow', 'The fund flow diagram makes it easy to see where the money goes.', 'resolved', 'Thank you for the kind words.', '2026-11-20 09:05:00');

COMMIT;
