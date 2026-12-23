export type Language = 'en' | 'bn';

/** The main labels in English and Bangla. Every key needs both; the compiler checks it. */
export const LABELS = {
  'app.name': { en: 'Boipara Desk', bn: 'বইপাড়া ডেস্ক' },
  'app.skip': { en: 'Skip to the page', bn: 'মূল পাতায় যান' },
  'app.menu': { en: 'Main menu', bn: 'প্রধান মেনু' },
  'app.more': { en: 'More', bn: 'আরও' },
  'app.signOut': { en: 'Sign out', bn: 'সাইন আউট' },
  'app.otherLanguage': { en: 'বাংলা', bn: 'English' },
  'app.loading': { en: 'Loading', bn: 'লোড হচ্ছে' },
  'app.tryAgain': { en: 'Try again', bn: 'আবার চেষ্টা করুন' },
  'app.cancel': { en: 'Cancel', bn: 'বাতিল' },
  'app.save': { en: 'Save', bn: 'সংরক্ষণ' },
  'app.search': { en: 'Search', bn: 'খুঁজুন' },
  'app.all': { en: 'All', bn: 'সব' },
  'app.previous': { en: 'Previous', bn: 'আগের' },
  'app.next': { en: 'Next', bn: 'পরের' },

  'signIn.title': { en: 'Sign in', bn: 'সাইন ইন' },
  'signIn.lead': {
    en: 'Every order has an owner, and every customer gets a reply.',
    bn: 'প্রতিটি অর্ডারের একজন দায়িত্বে, প্রতিটি ক্রেতা পাবেন উত্তর।',
  },
  'signIn.email': { en: 'Email', bn: 'ইমেইল' },
  'signIn.password': { en: 'Password', bn: 'পাসওয়ার্ড' },

  'nav.today': { en: 'Today', bn: 'আজ' },
  'nav.customers': { en: 'Customers', bn: 'ক্রেতা' },
  'nav.enquiries': { en: 'Enquiries', bn: 'অনুসন্ধান' },
  'nav.late': { en: 'Late and unowned', bn: 'বিলম্বিত ও মালিকহীন' },
  'nav.report': { en: 'Monthly report', bn: 'মাসিক প্রতিবেদন' },
  'nav.leave': { en: 'Leave', bn: 'ছুটি' },
  'nav.attendance': { en: 'Attendance', bn: 'হাজিরা' },
  'nav.roster': { en: 'Roster', bn: 'রোস্টার' },
  'nav.employees': { en: 'Employees', bn: 'কর্মী তালিকা' },
  'nav.settings': { en: 'Settings', bn: 'সেটিংস' },

  'role.owner': { en: 'Shop owner', bn: 'দোকানের মালিক' },
  'role.manager': { en: 'Manager', bn: 'ম্যানেজার' },
  'role.salesperson': { en: 'Salesperson', bn: 'বিক্রয়কর্মী' },
  'role.staff': { en: 'Staff', bn: 'কর্মী' },

  'today.hello': { en: 'Hello, {name}', bn: 'স্বাগতম, {name}' },
  'today.go': { en: 'Go to', bn: 'যান' },

  'employees.lead': {
    en: 'Who works here, what they may do, and who can take school orders.',
    bn: 'কে কাজ করেন, কার কী দায়িত্ব, আর কে স্কুলের অর্ডার নিতে পারেন।',
  },
  'employees.add': { en: 'Add employee', bn: 'কর্মী যোগ করুন' },
  'employees.edit': { en: 'Edit', bn: 'সম্পাদনা' },
  'employees.deactivate': { en: 'Deactivate', bn: 'নিষ্ক্রিয় করুন' },
  'employees.name': { en: 'Name', bn: 'নাম' },
  'employees.department': { en: 'Department', bn: 'বিভাগ' },
  'employees.role': { en: 'Role', bn: 'দায়িত্ব' },
  'employees.trained': { en: 'Trained for schools', bn: 'স্কুলের জন্য প্রশিক্ষিত' },
  'employees.leaveDays': { en: 'Leave days a year', bn: 'বছরে ছুটির দিন' },
  'employees.status': { en: 'Status', bn: 'অবস্থা' },
  'employees.active': { en: 'Active', bn: 'সক্রিয়' },
  'employees.inactive': { en: 'Inactive', bn: 'নিষ্ক্রিয়' },

  'settings.cap': { en: 'Open orders one person may hold', bn: 'একজনের কাছে সর্বোচ্চ খোলা অর্ডার' },
  'stage.new': { en: 'New', bn: 'নতুন' },
  'stage.quotation': { en: 'Quotation', bn: 'দরপত্র' },
  'stage.won': { en: 'Won', bn: 'সফল' },
  'stage.lost': { en: 'Lost', bn: 'ব্যর্থ' },
  'reason.created': { en: 'Created', bn: 'তৈরি' },
  'reason.manual': { en: 'Changed by hand', bn: 'হাতে পরিবর্তন' },
  'reason.leave_approved': { en: 'Leave approved', bn: 'ছুটি অনুমোদিত' },
  'reason.owner_on_leave': { en: 'Owner on leave', bn: 'দায়িত্বপ্রাপ্ত ব্যক্তি ছুটিতে' },
  'reason.check_in': { en: 'Check-in', bn: 'উপস্থিতি' },
  'reason.cap_reached': { en: 'Order limit reached', bn: 'অর্ডারের সীমা পূর্ণ' },
  'reason.book_fair': { en: 'Book fair', bn: 'বইমেলা' },
  'stage.select': { en: 'Select a stage', bn: 'একটি ধাপ বেছে নিন' },
  'stage.confirm': { en: 'Confirm final stage', bn: 'চূড়ান্ত ধাপ নিশ্চিত করুন' },
  'stage.finalWarning': {
    en: 'This change is final and cannot be undone.',
    bn: 'এই পরিবর্তন চূড়ান্ত এবং পূর্বাবস্থায় ফেরানো যাবে না।',
  },
  'app.confirm': { en: 'Confirm', bn: 'নিশ্চিত করুন' },
} satisfies Record<string, Record<Language, string>>;

export type LabelKey = keyof typeof LABELS;
