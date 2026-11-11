<?php

namespace Database\Seeders;

use App\Models\GradeLevel;
use App\Models\SchoolYear;
use App\Models\Subject;
use Illuminate\Database\Seeder;

class DepEdSubjectsMasterlistSeeder extends Seeder
{
    public function run(): void
    {
        // Remove unreferenced flat placeholder subjects seeded by legacy migration 2026_10_30_173800
        $legacyStubCodes = [
            'MATH7', 'SCI7', 'ENG7', 'FIL7', 'AP7', 'MAPEH7', 'ESP7', 'TLE7',
            'MATH8', 'SCI8', 'ENG8', 'FIL8', 'AP8', 'MAPEH8', 'ESP8', 'TLE8',
            'MATH9', 'SCI9', 'ENG9', 'FIL9', 'AP9', 'MAPEH9', 'ESP9', 'TLE9',
            'MATH10', 'SCI10', 'ENG10', 'FIL10', 'AP10', 'MAPEH10', 'ESP10', 'TLE10',
            'GENMATH11', 'ORALCOM11', 'EARTH11', 'EAPP11', 'PRECALC11', 'FABM11', 'CW11', 'CSS11', 'PE11',
            'STAT12', 'LIT12', 'PRACRES12', 'BASCALC12', 'FABM12', 'PHILPOL12', 'PROG12', 'PE12',
        ];
        Subject::whereIn('code', $legacyStubCodes)
            ->whereDoesntHave('schedules')
            ->whereDoesntHave('teachingLoads')
            ->delete();

        // Remove unreferenced Legacy JHS subjects so JHS strictly follows the MATATAG Curriculum
        Subject::where('curriculum_version', 'Legacy JHS')
            ->whereDoesntHave('schedules')
            ->whereDoesntHave('teachingLoads')
            ->whereDoesntHave('qualifiedTeachers')
            ->delete();

        $schoolYear = SchoolYear::firstOrCreate(
            ['name' => '2026-2027'],
            [
                'is_active' => true,
                'shs_grade12_is_pilot' => false,
                'jhs_matatag_grades' => [7, 8, 9, 10],
            ]
        );

        $gradeLevelIds = [];
        for ($g = 7; $g <= 12; $g++) {
            $gl = GradeLevel::firstOrCreate(
                ['level' => $g],
                [
                    'name' => "Grade {$g}",
                    'education_level' => $g >= 11 ? 'Senior High' : 'Junior High',
                ]
            );
            $gradeLevelIds[$g] = $gl->id;
        }

        $subjects = $this->catalogData();
        $codeToId = [];

        foreach ($subjects as $entry) {
            $grades = $entry['grades'];
            $prereqCodes = $entry['prerequisites'] ?? [];
            $isShs = ($entry['education_level'] === 'Senior High') || (min($grades) >= 11);
            $keyStage = $entry['key_stage'] ?? ($isShs ? 'Key Stage 4' : 'Key Stage 3');
            $learningArea = $entry['learning_area']
                ?? ($isShs
                    ? ($entry['cluster'] ?? ($entry['strand'] ?? $entry['subject_type']))
                    : $entry['name']);

            // Preserve existing Admin-modified records: firstOrCreate never overwrites user edits
            $subject = Subject::firstOrCreate(
                ['code' => $entry['code']],
                [
                    'name' => $entry['name'],
                    'description' => $entry['description'] ?? null,
                    'education_level' => $entry['education_level'],
                    'key_stage' => $keyStage,
                    'learning_area' => $learningArea,
                    'curriculum_version' => $entry['curriculum_version'],
                    'subject_type' => $entry['subject_type'],
                    'track' => $entry['track'] ?? null,
                    'cluster' => $entry['cluster'] ?? null,
                    'nc_equivalent' => $entry['nc_equivalent'] ?? null,
                    'grade_level' => min($grades),
                    'strand' => $entry['strand'] ?? null,
                    'weekly_hours' => $entry['weekly_hours'] ?? 4,
                    'color' => $entry['color'] ?? $this->defaultColor($entry['education_level'], $entry['track'] ?? null),
                    'needs_review' => false,
                    'is_national_reference' => true,
                ]
            );

            $codeToId[$entry['code']] = $subject->id;

            // Attach multi-grade relationships only if none exist yet (preserving admin grade changes)
            if ($subject->subjectGradeLevelEntries()->count() === 0) {
                foreach ($grades as $g) {
                    if (isset($gradeLevelIds[$g])) {
                        $subject->gradeLevelModels()->syncWithoutDetaching([
                            $gradeLevelIds[$g] => [
                                'school_year_id' => $schoolYear->id,
                                'semester' => $entry['semester'] ?? null,
                            ],
                        ]);
                    }
                }
            }
        }

        // Link prerequisites after all subjects are ensured
        foreach ($subjects as $entry) {
            $prereqCodes = $entry['prerequisites'] ?? [];
            if (empty($prereqCodes)) {
                continue;
            }

            $subjectId = $codeToId[$entry['code']] ?? Subject::where('code', $entry['code'])->value('id');
            if (!$subjectId) {
                continue;
            }

            $subject = Subject::find($subjectId);
            if ($subject && $subject->prerequisites()->count() === 0) {
                $prereqIds = [];
                foreach ($prereqCodes as $pCode) {
                    $pid = $codeToId[$pCode] ?? Subject::where('code', $pCode)->value('id');
                    if ($pid && $pid !== $subjectId) {
                        $prereqIds[] = $pid;
                    }
                }
                if (!empty($prereqIds)) {
                    $subject->prerequisites()->syncWithoutDetaching($prereqIds);
                }
            }
        }
    }

    private function defaultColor(string $educationLevel, ?string $track): string
    {
        if ($educationLevel === 'Junior High') {
            return '#059669';
        }
        if ($track === 'TechPro' || $track === 'TVL') {
            return '#0D9488';
        }
        return '#047857';
    }

    private function catalogData(): array
    {
        $items = [];

        // ── 2.1 JHS MATATAG / Revised K to 10 Curriculum (Grades 7–10) ───────────
        $matatagJhs = [
            ['JHS-FIL', 'Filipino', 'Filipino', '#D97706', 'MATATAG JHS Learning Area: Filipino (Grades 7–10).'],
            ['JHS-ENG', 'English', 'English', '#7C3AED', 'MATATAG JHS Learning Area: English (Grades 7–10).'],
            ['JHS-MATH', 'Mathematics', 'Mathematics', '#2563EB', 'MATATAG JHS Learning Area: Mathematics (Grades 7–10).'],
            ['JHS-SCI', 'Science', 'Science', '#0D9488', 'MATATAG JHS Learning Area: Science (Grades 7–10).'],
            ['JHS-AP', 'Araling Panlipunan', 'Araling Panlipunan', '#EA580C', 'MATATAG JHS Learning Area: Araling Panlipunan (Grades 7–10).'],
            ['JHS-VE', 'Values Education', 'Values Education', '#4F46E5', 'MATATAG JHS Learning Area: Values Education (Grades 7–10).'],
            ['JHS-MAPEH', 'Music, Arts, Physical Education and Health', 'MAPEH', '#059669', 'Combined MATATAG JHS MAPEH learning area (configurable per school).'],
            ['JHS-TLE', 'Technology and Livelihood Education', 'TLE', '#0284C7', 'MATATAG JHS TLE learning area (school-configurable specializations).'],
        ];
        foreach ($matatagJhs as [$code, $name, $learningArea, $color, $desc]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'description' => $desc,
                'education_level' => 'Junior High',
                'key_stage' => 'Key Stage 3',
                'learning_area' => $learningArea,
                'curriculum_version' => 'MATATAG',
                'subject_type' => 'Learning Area',
                'grades' => [7, 8, 9, 10],
                'weekly_hours' => 4,
                'color' => $color,
            ];
        }

        // ── 3.1A Strengthened SHS Core Subjects (Grade 11) ──────────────────────
        $sshsCore = [
            ['SSHS-CORE-001', 'Effective Communication / Mabisang Komunikasyon', [11]],
            ['SSHS-CORE-002', 'General Mathematics', [11]],
            ['SSHS-CORE-003', 'General Science', [11]],
            ['SSHS-CORE-004', 'Life and Career Skills', [11]],
            ['SSHS-CORE-005', 'Pag-aaral ng Kasaysayan at Lipunang Pilipino', [11]],
        ];
        foreach ($sshsCore as [$code, $name, $grades]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'description' => 'Strengthened SHS Core Subject.',
                'education_level' => 'Senior High',
                'curriculum_version' => 'Strengthened SHS',
                'subject_type' => 'Core',
                'grades' => $grades,
                'weekly_hours' => 4,
                'status' => 'active',
                'is_offered' => true,
            ];
        }

        // ── 3.1B Strengthened SHS Academic Electives ────────────────────────────
        $ash = [
            ['SSHS-ASH-001', 'Arts 1 – Creative Industries (Visual Art, Literary Art, Media Art, Applied Art, and Traditional Art)', [11], []],
            ['SSHS-ASH-002', 'Arts 2 – Creative Industries (Music, Dance, and Theater)', [11], []],
            ['SSHS-ASH-003', 'Citizenship and Civic Engagement', [11, 12], []],
            ['SSHS-ASH-004', 'Contemporary Literature 1', [11, 12], []],
            ['SSHS-ASH-005', 'Contemporary Literature 2', [11, 12], ['SSHS-ASH-004']],
            ['SSHS-ASH-006', 'Creative Composition 1', [11], []],
            ['SSHS-ASH-007', 'Creative Composition 2', [11], ['SSHS-ASH-006']],
            ['SSHS-ASH-008', 'Filipino 1 – Wika at Komunikasyon sa Akademikong Filipino', [11, 12], []],
            ['SSHS-ASH-009', 'Filipino 2 – Filipino para sa Larang Teknikal-Propesyonal / Isports / Sining at Disenyo', [12], ['SSHS-ASH-008']],
            ['SSHS-ASH-010', 'Filipino Identity Through the Arts', [11], []],
            ['SSHS-ASH-011', 'Introduction to Philosophy', [11], []],
            ['SSHS-ASH-012', 'Leadership and Management in the Arts', [11], []],
            ['SSHS-ASH-013', 'Malikhaing Pagsulat', [11, 12], []],
            ['SSHS-ASH-014', 'Philippine Governance (Philippine Politics and Governance)', [11, 12], []],
            ['SSHS-ASH-015', 'Social Sciences (Theory and Practice)', [11, 12], []],
        ];
        foreach ($ash as [$code, $name, $grades, $prereqs]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'education_level' => 'Senior High',
                'curriculum_version' => 'Strengthened SHS',
                'subject_type' => 'Elective',
                'track' => 'Academic',
                'cluster' => 'Arts, Social Sciences, and Humanities',
                'grades' => $grades,
                'prerequisites' => $prereqs,
                'status' => 'inactive',
                'is_offered' => false,
            ];
        }

        $be = [
            ['SSHS-BE-001', 'Business 1 – Basic Accounting', [11], []],
            ['SSHS-BE-002', 'Business 2 – Business Finance and Income Taxation', [11, 12], ['SSHS-BE-001']],
            ['SSHS-BE-003', 'Business 3 – Business Economics', [11, 12], ['SSHS-BE-001']],
            ['SSHS-BE-004', 'Contemporary Marketing', [11, 12], []],
            ['SSHS-BE-005', 'Entrepreneurship', [12], []],
            ['SSHS-BE-006', 'Introduction to Organization and Management', [11], []],
        ];
        foreach ($be as [$code, $name, $grades, $prereqs]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'education_level' => 'Senior High',
                'curriculum_version' => 'Strengthened SHS',
                'subject_type' => 'Elective',
                'track' => 'Academic',
                'cluster' => 'Business and Entrepreneurship',
                'grades' => $grades,
                'prerequisites' => $prereqs,
                'status' => 'inactive',
                'is_offered' => false,
            ];
        }

        $stem = [
            ['SSHS-STEM-001', 'Advanced Mathematics 1', [12], ['SSHS-CORE-002'], false],
            ['SSHS-STEM-002', 'Advanced Mathematics 2', [12], ['SSHS-STEM-001'], false],
            ['SSHS-STEM-003', 'Biology 1', [11], [], false],
            ['SSHS-STEM-004', 'Biology 2', [11], ['SSHS-STEM-003'], false],
            ['SSHS-STEM-005', 'Biology 3', [12], ['SSHS-STEM-004'], false],
            ['SSHS-STEM-006', 'Biology 4', [12], ['SSHS-STEM-005'], false],
            ['SSHS-STEM-007', 'Chemistry 1', [11], [], false],
            ['SSHS-STEM-008', 'Chemistry 2', [11], ['SSHS-STEM-007'], false],
            ['SSHS-STEM-009', 'Chemistry 3', [12], ['SSHS-STEM-008'], false],
            ['SSHS-STEM-010', 'Chemistry 4', [12], ['SSHS-STEM-009'], false],
            ['SSHS-STEM-011', 'Database Management', [12], [], false],
            ['SSHS-STEM-012', 'Earth and Space Science 1', [11], [], false],
            ['SSHS-STEM-013', 'Earth and Space Science 2', [11], ['SSHS-STEM-012'], false],
            ['SSHS-STEM-014', 'Earth and Space Science 3', [12], ['SSHS-STEM-013'], false],
            ['SSHS-STEM-015', 'Earth and Space Science 4', [12], ['SSHS-STEM-014'], false],
            ['SSHS-STEM-016', 'Empowerment Technologies', [11, 12], [], false],
            ['SSHS-STEM-017', 'Finite Mathematics 1', [11, 12], [], false],
            ['SSHS-STEM-018', 'Finite Mathematics 2', [11, 12], ['SSHS-STEM-017'], false],
            ['SSHS-STEM-019', 'Fundamentals of Data Analytics', [12], [], false],
            ['SSHS-STEM-020', 'General Science 3', [12], ['SSHS-CORE-003'], false],
            ['SSHS-STEM-021', 'General Science 4', [12], ['SSHS-STEM-020'], false],
            ['SSHS-STEM-022', 'Physics 1', [11], [], false],
            ['SSHS-STEM-023', 'Physics 2', [11], ['SSHS-STEM-022'], false],
            ['SSHS-STEM-024', 'Physics 3', [12], ['SSHS-STEM-023'], false],
            ['SSHS-STEM-025', 'Physics 4', [12], ['SSHS-STEM-024'], false],
            ['SSHS-STEM-026', 'Pre-Calculus 1', [12], ['SSHS-CORE-002'], false],
            ['SSHS-STEM-027', 'Pre-Calculus 2', [12], ['SSHS-STEM-026'], false],
            ['SSHS-STEM-028', 'Trigonometry 1', [12], ['SSHS-CORE-002'], false],
            ['SSHS-STEM-029', 'Trigonometry 2', [12], ['SSHS-STEM-028'], false],
            // Updated Grade 12 Strengthened SHS CG releases (flagged for Admin review on alignment)
            ['SSHS-STEM-030', 'Basic Calculus', [12], ['SSHS-STEM-026'], true],
            ['SSHS-STEM-031', 'Conceptual Biology and Earth and Space', [12], ['SSHS-CORE-003'], true],
            ['SSHS-STEM-032', 'Conceptual Physics and Chemistry in Daily Life', [12], ['SSHS-CORE-003'], true],
        ];
        foreach ($stem as [$code, $name, $grades, $prereqs, $needsReview]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'education_level' => 'Senior High',
                'curriculum_version' => 'Strengthened SHS',
                'subject_type' => 'Elective',
                'track' => 'Academic',
                'cluster' => 'Science, Technology, Engineering, and Mathematics',
                'grades' => $grades,
                'prerequisites' => $prereqs,
                'needs_review' => $needsReview,
                'status' => 'inactive',
                'is_offered' => false,
            ];
        }

        $shw = [
            ['SSHS-SHW-001', 'Exercise and Sports Programming', [12], []],
            ['SSHS-SHW-002', 'Human Movement 1 – Basic Anatomy in Sports and Exercise', [11], []],
            ['SSHS-SHW-003', 'Human Movement 2 – Motor Skills Development', [11], ['SSHS-SHW-002']],
            ['SSHS-SHW-004', 'Physical Education 1 – Fitness and Recreation', [11, 12], []],
            ['SSHS-SHW-005', 'Physical Education 2 – Sports and Dance', [11, 12], ['SSHS-SHW-004']],
            ['SSHS-SHW-006', 'Safety and First Aid', [12], []],
            ['SSHS-SHW-007', 'Sports Activity Management', [11, 12], []],
            ['SSHS-SHW-008', 'Sports Coaching', [11], []],
            ['SSHS-SHW-009', 'Sports Officiating', [11], []],
        ];
        foreach ($shw as [$code, $name, $grades, $prereqs]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'education_level' => 'Senior High',
                'curriculum_version' => 'Strengthened SHS',
                'subject_type' => 'Elective',
                'track' => 'Academic',
                'cluster' => 'Sports, Health, and Wellness',
                'grades' => $grades,
                'prerequisites' => $prereqs,
                'status' => 'inactive',
                'is_offered' => false,
            ];
        }

        $fe = [
            ['SSHS-FE-001', 'Arts Apprenticeship – Dance', [12]],
            ['SSHS-FE-002', 'Arts Apprenticeship – Music', [12]],
            ['SSHS-FE-003', 'Arts Apprenticeship – Theater Arts', [12]],
            ['SSHS-FE-004', 'Arts Apprenticeship – Literary Arts', [12]],
            ['SSHS-FE-005', 'Arts Apprenticeship – Visual, Media, Applied, and Traditional Art', [12]],
            ['SSHS-FE-006', 'Creative Production and Presentation', [12]],
            ['SSHS-FE-007', 'Design and Innovation', [12]],
            ['SSHS-FE-008', 'Research Methods', [12]],
            ['SSHS-FE-009', 'Field Exposure (In-Campus)', [12]],
            ['SSHS-FE-010', 'Field Exposure (Off-Campus)', [12]],
            ['SSHS-FE-011', 'Work Immersion', [12]],
        ];
        foreach ($fe as [$code, $name, $grades]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'education_level' => 'Senior High',
                'curriculum_version' => 'Strengthened SHS',
                'subject_type' => 'Elective',
                'track' => 'Academic',
                'cluster' => 'Field Experience',
                'grades' => $grades,
                'status' => 'inactive',
                'is_offered' => false,
            ];
        }

        // ── 3.1C Strengthened SHS TechPro Electives ─────────────────────────────
        $techPro = [
            // Cluster 1: Aesthetic, Wellness, and Human Care
            ['SSHS-AWHC-001', 'Aesthetic Services (Beauty Care)', [11, 12], 'Aesthetic, Wellness, and Human Care', 'NC II'],
            ['SSHS-AWHC-002', 'Barbering Services', [11, 12], 'Aesthetic, Wellness, and Human Care', 'NC II'],
            ['SSHS-AWHC-003', 'Caregiving (Adult Care)', [11, 12], 'Aesthetic, Wellness, and Human Care', 'NC II'],
            ['SSHS-AWHC-004', 'Caregiving (Child Care)', [11, 12], 'Aesthetic, Wellness, and Human Care', 'NC II'],
            ['SSHS-AWHC-005', 'Hairdressing Services', [11, 12], 'Aesthetic, Wellness, and Human Care', 'NC II'],
            ['SSHS-AWHC-006', 'Wellness Services (Hilot/Massage)', [11, 12], 'Aesthetic, Wellness, and Human Care', 'NC II'],
            // Cluster 2: Agri-Fishery Business and Food Innovation
            ['SSHS-AF-001', 'Agricultural Crops Production', [11, 12], 'Agri-Fishery Business and Food Innovation', 'NC II'],
            ['SSHS-AF-002', 'Agro-entrepreneurship', [11, 12], 'Agri-Fishery Business and Food Innovation', 'NC II'],
            ['SSHS-AF-003', 'Aquaculture', [11, 12], 'Agri-Fishery Business and Food Innovation', 'NC II'],
            ['SSHS-AF-004', 'Fish Capture Operation', [11, 12], 'Agri-Fishery Business and Food Innovation', 'NC II'],
            ['SSHS-AF-005', 'Food Processing', [11, 12], 'Agri-Fishery Business and Food Innovation', 'NC II'],
            ['SSHS-AF-006', 'Organic Agriculture Production', [11, 12], 'Agri-Fishery Business and Food Innovation', 'NC II'],
            ['SSHS-AF-007', 'Poultry Production (Chicken)', [11, 12], 'Agri-Fishery Business and Food Innovation', 'NC II'],
            ['SSHS-AF-008', 'Ruminants Production', [11, 12], 'Agri-Fishery Business and Food Innovation', 'NC II'],
            ['SSHS-AF-009', 'Swine Production', [11, 12], 'Agri-Fishery Business and Food Innovation', 'NC II'],
            // Cluster 3: Artisanry and Creative Enterprise
            ['SSHS-ACE-001', 'Garments Artisanry', [11, 12], 'Artisanry and Creative Enterprise', 'NC II'],
            ['SSHS-ACE-002', 'Handicrafts: Weaving', [11, 12], 'Artisanry and Creative Enterprise', 'NC II'],
            // Cluster 4: Automotive and Small Engine Technologies
            ['SSHS-AUTO-001', 'Automotive Servicing (Electrical Repair)', [12], 'Automotive and Small Engine Technologies', 'NC II'],
            ['SSHS-AUTO-002', 'Automotive Servicing (Engine and Chassis Repairs)', [12], 'Automotive and Small Engine Technologies', 'NC II'],
            ['SSHS-AUTO-003', 'Driving and Automotive Servicing', [11, 12], 'Automotive and Small Engine Technologies', 'Driving NC II / Automotive Servicing NC I'],
            ['SSHS-AUTO-004', 'Motorcycle and Small Engine Servicing', [11, 12], 'Automotive and Small Engine Technologies', 'NC II'],
            // Cluster 5: Construction and Building Technologies
            ['SSHS-CBT-001', 'Carpentry', [11, 12], 'Construction and Building Technologies', 'NC I / NC II'],
            ['SSHS-CBT-002', 'Construction Operation', [11, 12], 'Construction and Building Technologies', 'NC I / NC II'],
            ['SSHS-CBT-003', 'Manual Metal Arc Welding', [11, 12], 'Construction and Building Technologies', 'NC I / NC II'],
            ['SSHS-CBT-004', 'Technical Drafting', [11, 12], 'Construction and Building Technologies', 'NC II'],
            // Cluster 6: Creative Arts and Design Technologies
            ['SSHS-CADT-001', 'Animation', [11, 12], 'Creative Arts and Design Technologies', 'NC II'],
            ['SSHS-CADT-002', 'Illustration', [11, 12], 'Creative Arts and Design Technologies', 'NC II'],
            ['SSHS-CADT-003', 'Visual Graphic Design', [11, 12], 'Creative Arts and Design Technologies', 'NC III'],
            // Cluster 7: Hospitality and Tourism
            ['SSHS-HT-001', 'Bakery Operation', [11, 12], 'Hospitality and Tourism', 'NC II'],
            ['SSHS-HT-002', 'Events Management Services', [11, 12], 'Hospitality and Tourism', 'NC III'],
            ['SSHS-HT-003', 'Food and Beverage Operation', [11, 12], 'Hospitality and Tourism', 'NC II'],
            ['SSHS-HT-004', 'Hotel Operation (Front Office Services)', [11, 12], 'Hospitality and Tourism', 'NC II'],
            ['SSHS-HT-005', 'Hotel Operation (Housekeeping Services)', [11, 12], 'Hospitality and Tourism', 'NC II'],
            ['SSHS-HT-006', 'Kitchen Operation', [11, 12], 'Hospitality and Tourism', 'NC II'],
            ['SSHS-HT-007', 'Tourism Services', [11, 12], 'Hospitality and Tourism', 'NC II'],
            // Cluster 8: Industrial Technologies
            ['SSHS-IND-001', 'Commercial Air-Conditioning Installation and Servicing', [12], 'Industrial Technologies', 'NC III'],
            ['SSHS-IND-002', 'Domestic Refrigeration and Air-Conditioning Servicing', [11, 12], 'Industrial Technologies', 'NC II'],
            ['SSHS-IND-003', 'Electrical Installation Maintenance', [11, 12], 'Industrial Technologies', 'NC II'],
            ['SSHS-IND-004', 'Electronics Product Assembly and Servicing', [11, 12], 'Industrial Technologies', 'NC II'],
            ['SSHS-IND-005', 'Mechatronics', [12], 'Industrial Technologies', 'NC II'],
            ['SSHS-IND-006', 'Photovoltaic Systems Installation', [11, 12], 'Industrial Technologies', 'NC II'],
            // Cluster 9: ICT Support and Computer Programming Technologies
            ['SSHS-ICT-001', 'Broadband Installation', [11, 12], 'ICT Support and Computer Programming Technologies', 'NC II'],
            ['SSHS-ICT-002', 'Computer Programming (Java)', [11, 12], 'ICT Support and Computer Programming Technologies', 'NC III'],
            ['SSHS-ICT-003', 'Computer Programming (.Net Technology)', [11, 12], 'ICT Support and Computer Programming Technologies', 'NC III'],
            ['SSHS-ICT-004', 'Computer Programming (Oracle Database)', [11, 12], 'ICT Support and Computer Programming Technologies', 'NC III'],
            ['SSHS-ICT-005', 'Computer Systems Servicing', [11, 12], 'ICT Support and Computer Programming Technologies', 'NC II'],
            ['SSHS-ICT-006', 'Contact Center Services', [11, 12], 'ICT Support and Computer Programming Technologies', 'NC II'],
            // Cluster 10: Maritime Transport
            ['SSHS-MT-001', 'Marine Engineering at the Support Level', [11, 12], 'Maritime Transport', 'Non-NC'],
            ['SSHS-MT-002', 'Marine Transportation at the Support Level', [11, 12], 'Maritime Transport', 'Non-NC'],
            ['SSHS-MT-003', 'Ships Catering Services', [11, 12], 'Maritime Transport', 'NC I / NC II'],
        ];
        foreach ($techPro as [$code, $name, $grades, $cluster, $nc]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'education_level' => 'Senior High',
                'curriculum_version' => 'Strengthened SHS',
                'subject_type' => 'Elective',
                'track' => 'TechPro',
                'cluster' => $cluster,
                'nc_equivalent' => $nc,
                'grades' => $grades,
                'status' => 'inactive',
                'is_offered' => false,
            ];
        }

        // ── 4.1 Legacy SHS Core Subjects (Grades 11–12) ─────────────────────────
        $legacyShsCore = [
            ['LSHS-CORE-01', 'Oral Communication'],
            ['LSHS-CORE-02', 'Reading and Writing Skills'],
            ['LSHS-CORE-03', '21st Century Literature from the Philippines and the World'],
            ['LSHS-CORE-04', 'Media and Information Literacy'],
            ['LSHS-CORE-05', 'Komunikasyon at Pananaliksik sa Wika at Kulturang Filipino'],
            ['LSHS-CORE-06', "Pagbasa at Pagsusuri ng Iba't Ibang Teksto Tungo sa Pananaliksik"],
            ['LSHS-CORE-07', 'Personal Development'],
            ['LSHS-CORE-08', 'Physical Education and Health / HOPE'],
            ['LSHS-CORE-09', 'General Mathematics'],
            ['LSHS-CORE-10', 'Statistics and Probability'],
            ['LSHS-CORE-11', 'Earth and Life Science'],
            ['LSHS-CORE-12', 'Physical Science'],
            ['LSHS-CORE-13', 'Understanding Culture, Society, and Politics'],
            ['LSHS-CORE-14', 'Contemporary Philippine Arts from the Regions'],
            ['LSHS-CORE-15', 'Introduction to the Philosophy of the Human Person'],
        ];
        foreach ($legacyShsCore as [$code, $name]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'description' => 'Legacy K to 12 SHS Core Subject (internal system code).',
                'education_level' => 'Senior High',
                'curriculum_version' => 'Legacy SHS',
                'subject_type' => 'Core',
                'grades' => [11, 12],
                'weekly_hours' => 4,
                'status' => 'active',
                'is_offered' => true,
            ];
        }

        // ── 4.2 Legacy SHS Applied Subjects (Grades 11–12) ──────────────────────
        $legacyShsApplied = [
            ['LSHS-APP-01', 'English for Academic and Professional Purposes', []],
            ['LSHS-APP-02', 'Practical Research 1', []],
            ['LSHS-APP-03', 'Practical Research 2', ['LSHS-APP-02']],
            ['LSHS-APP-04', 'Filipino sa Piling Larang (Akademik)', []],
            ['LSHS-APP-05', 'Filipino sa Piling Larang (Tech-Voc)', []],
            ['LSHS-APP-06', 'Empowerment Technologies', []],
            ['LSHS-APP-07', 'Entrepreneurship', []],
            ['LSHS-APP-08', 'Inquiries, Investigations and Immersion', ['LSHS-APP-02']],
            ['LSHS-APP-09', 'Work Immersion / Research / Career Advocacy / Culminating Activity', []],
        ];
        foreach ($legacyShsApplied as [$code, $name, $prereqs]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'description' => 'Legacy K to 12 SHS Applied Subject (internal system code).',
                'education_level' => 'Senior High',
                'curriculum_version' => 'Legacy SHS',
                'subject_type' => 'Applied',
                'grades' => [11, 12],
                'prerequisites' => $prereqs,
                'weekly_hours' => 4,
                'status' => 'active',
                'is_offered' => true,
            ];
        }

        // ── 4.3 Legacy SHS Specialized Subjects (Examples per Track/Strand) ─────
        $legacySpecialized = [
            // ABM
            ['LSHS-ABM-01', 'Applied Economics', 'Academic', 'ABM', 'ABM', []],
            ['LSHS-ABM-02', 'Business Ethics and Social Responsibility', 'Academic', 'ABM', 'ABM', []],
            ['LSHS-ABM-03', 'Fundamentals of Accountancy, Business and Management 1', 'Academic', 'ABM', 'ABM', []],
            ['LSHS-ABM-04', 'Fundamentals of Accountancy, Business and Management 2', 'Academic', 'ABM', 'ABM', ['LSHS-ABM-03']],
            ['LSHS-ABM-05', 'Business Math', 'Academic', 'ABM', 'ABM', []],
            ['LSHS-ABM-06', 'Business Finance', 'Academic', 'ABM', 'ABM', []],
            ['LSHS-ABM-07', 'Organization and Management', 'Academic', 'ABM', 'ABM', []],
            ['LSHS-ABM-08', 'Principles of Marketing', 'Academic', 'ABM', 'ABM', []],
            // STEM
            ['LSHS-STEM-01', 'Pre-Calculus', 'Academic', 'STEM', 'STEM', []],
            ['LSHS-STEM-02', 'Basic Calculus', 'Academic', 'STEM', 'STEM', ['LSHS-STEM-01']],
            ['LSHS-STEM-03', 'General Biology', 'Academic', 'STEM', 'STEM', []],
            ['LSHS-STEM-04', 'General Physics', 'Academic', 'STEM', 'STEM', []],
            ['LSHS-STEM-05', 'General Chemistry', 'Academic', 'STEM', 'STEM', []],
            // HUMSS
            ['LSHS-HUMSS-01', 'Creative Writing / Malikhaing Pagsulat', 'Academic', 'HUMSS', 'HUMSS', []],
            ['LSHS-HUMSS-02', 'Introduction to World Religions and Belief Systems', 'Academic', 'HUMSS', 'HUMSS', []],
            ['LSHS-HUMSS-03', 'Creative Nonfiction', 'Academic', 'HUMSS', 'HUMSS', ['LSHS-HUMSS-01']],
            ['LSHS-HUMSS-04', 'Trends, Networks, and Critical Thinking in the 21st Century Culture', 'Academic', 'HUMSS', 'HUMSS', []],
            ['LSHS-HUMSS-05', 'Philippine Politics and Governance', 'Academic', 'HUMSS', 'HUMSS', []],
            ['LSHS-HUMSS-06', 'Community Engagement, Solidarity and Citizenship', 'Academic', 'HUMSS', 'HUMSS', []],
            ['LSHS-HUMSS-07', 'Disciplines and Ideas in the Social Sciences', 'Academic', 'HUMSS', 'HUMSS', []],
            ['LSHS-HUMSS-08', 'Disciplines and Ideas in the Applied Social Sciences', 'Academic', 'HUMSS', 'HUMSS', ['LSHS-HUMSS-07']],
        ];
        foreach ($legacySpecialized as [$code, $name, $track, $cluster, $strand, $prereqs]) {
            $items[] = [
                'code' => $code,
                'name' => $name,
                'description' => "Legacy K to 12 SHS Specialized Subject ({$strand}) — internal system code.",
                'education_level' => 'Senior High',
                'curriculum_version' => 'Legacy SHS',
                'subject_type' => 'Specialized',
                'track' => $track,
                'cluster' => $cluster,
                'strand' => $strand,
                'grades' => [11, 12],
                'prerequisites' => $prereqs,
                'weekly_hours' => 4,
                'status' => 'inactive',
                'is_offered' => false,
            ];
        }

        return $items;
    }
}
