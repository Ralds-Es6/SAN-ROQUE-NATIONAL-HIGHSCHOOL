<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Database Seeder Accounts (Loaded Strictly From .env)
    |--------------------------------------------------------------------------
    |
    | Account credentials and personal details for seeded accounts must live
    | in the environment (.env) rather than being hardcoded in PHP seeders.
    |
    */

    'admin' => [
        'name' => env('SEED_ADMIN_NAME'),
        'email' => env('SEED_ADMIN_EMAIL'),
        'password' => env('SEED_ADMIN_PASSWORD'),
    ],

    'teacher' => [
        'name' => env('SEED_TEACHER_NAME'),
        'email' => env('SEED_TEACHER_EMAIL'),
        'password' => env('SEED_TEACHER_PASSWORD'),
        'employee_id' => env('SEED_TEACHER_EMPLOYEE_ID'),
        'position' => env('SEED_TEACHER_POSITION', 'Teacher I'),
        'specialization' => env('SEED_TEACHER_SPECIALIZATION', 'General Education'),
        'department' => env('SEED_TEACHER_DEPARTMENT', 'JHS'),
        'grade_level' => (int) env('SEED_TEACHER_GRADE_LEVEL', 10),
    ],

    'student' => [
        'name' => env('SEED_STUDENT_NAME'),
        'email' => env('SEED_STUDENT_EMAIL'),
        'password' => env('SEED_STUDENT_PASSWORD'),
        'lrn' => env('SEED_STUDENT_LRN'),
        'class_name' => env('SEED_STUDENT_CLASS_NAME', 'Grade 10 - Rizal'),
        'class_section' => env('SEED_STUDENT_CLASS_SECTION', 'Rizal'),
        'class_grade_level' => (int) env('SEED_STUDENT_CLASS_GRADE_LEVEL', 10),
        'class_room' => env('SEED_STUDENT_CLASS_ROOM', 'Room 202'),
    ],
];

