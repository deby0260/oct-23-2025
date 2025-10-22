# Students CSV Import Guide

## CSV Format

The Students page supports importing student records from CSV files with student and guardian information. The CSV file should have the following format:

### Required Columns
- **FullName** (or "Full Name", "name", "student name") - The student's full name

### Optional Columns
- **Grade Level** (or "Grade", "Class") - The student's grade/class level
- **ID Number** (or "ID", "Student ID") - The student's ID number
- **Profile Picture** (or "Picture", "Photo", "Image") - URL to student's profile picture
- **Email** - The student's email address
- **Contact** (or "Phone") - The student's contact number
- **Guardian Name** - The guardian's full name
- **Guardian Gmail** (or "Guardian Email", "Guardian Contact Email") - The guardian's email address
- **Guardian Contact** - The guardian's contact number

## Example CSV File

```csv
Profile Picture,ID Number,FullName,Grade Level,Guardian Name,Guardian Gmail,Guardian Contact
https://example.com/pic1.jpg,STU001,John Smith,Grade 5,Maria Smith,maria.smith@gmail.com,555-0101
https://example.com/pic2.jpg,STU002,Jane Doe,Grade 6,Robert Doe,robert.doe@gmail.com,555-0102
https://example.com/pic3.jpg,STU003,Michael Johnson,Grade 5,Sarah Johnson,sarah.j@gmail.com,555-0103
https://example.com/pic4.jpg,STU004,Sarah Williams,Grade 7,James Williams,james.w@gmail.com,555-0104
```

## Column Name Variations

The system is flexible with column names. It recognizes:
- **Name fields**: "fullname", "full name", "name", "student name"
- **Grade fields**: "gradelevel", "grade level", "grade", "class"
- **ID fields**: "idnumber", "id number", "id", "student id"
- **Picture fields**: "profilepicture", "profile picture", "picture", "photo", "image"
- **Email fields**: "email"
- **Contact fields**: "contact", "phone"
- **Guardian Name fields**: "guardianname", "guardian name"
- **Guardian Email fields**: "guardianemail", "guardian email", "guardian gmail", "guardianmail"
- **Guardian Contact fields**: "guardiancontact", "guardian contact"

## How to Import

1. Click the **"IMPORT CSV"** button in the Students page header
2. Select your CSV file from your computer
3. The system will parse the file and display the number of students imported
4. Students will be saved to both the **Students** and **StudentData** collections in Firebase
5. Families will automatically be created in the Family List based on guardian information

## Data Flow

When you import student data:
1. **Students Collection**: Stores complete student information
2. **StudentData Collection**: Stores student data for family list integration
3. **Family List**: Automatically creates family cards based on guardian names with:
   - Student profile picture as the family avatar
   - Guardian name as the family name
   - Student name and grade level displayed
   - Guardian contact information

## Features

- **Search**: Use the search bar to find students by name, ID, or grade
- **Edit**: Click the edit icon on any student card to modify their information
- **Delete**: Click the delete icon to remove a student record
- **View**: Student cards display all available information including guardian details
- **Family Integration**: Families are automatically created and displayed in the Family List page

## Notes

- The student name (FullName) is required; records without names will be skipped
- Guardian name is recommended for family list integration
- Each imported student gets a unique ID automatically
- Import timestamps are recorded for tracking purposes
- Duplicate imports will create separate records (no deduplication)
- Profile pictures should be valid image URLs
- Guardian information is used to group students into families in the Family List

