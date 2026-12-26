// Seules ces constantes peuvent être interpolées dans les requêtes.
const accounts = new Map([
    ['student', { table: 'students', fields: 'id, full_name, email, student_code, program_id, academic_year' }],
    ['teacher', { table: 'teachers', fields: 'id, full_name, email' }],
    ['admin', { table: 'administrators', fields: 'id, full_name, email' }]
]);

module.exports = accounts;
