# Story map

BMAD agent: Architect

Every story has one unit that is responsible for it. The web unit builds the screen of each story after its API.

| Story | Unit | Owner | Criteria | Screen |
|---|---|---|---|---|
| A1 Record a customer | crm | Sefat | 6 | Customers |
| A2 Find a customer and see their history | crm | Sefat | 4 | Customers, Customer |
| A3 Record an enquiry with its first follow-up | crm | Sefat | 11 | New enquiry |
| A4 Move an enquiry through its stages | crm | Sefat | 7 | Enquiry |
| A5 List enquiries with filters | crm | Sefat | 3 | Enquiries |
| B1 Complete a follow-up and set the next one | crm | Sefat | 5 | Enquiry, Today |
| B2 See follow-ups two working days late | crm | Sefat | 4 | Late and unowned |
| B3 Read the monthly report | crm | Sefat | 8 | Monthly report |
| C1 Sign in | core | Sazzad | 5 | Sign in |
| C2 Manage employees | core | Sazzad | 6 | Employees |
| C3 Set the open orders cap | core | Sazzad | 2 | Settings |
| D1 Request leave | hr | Mostafiz | 12 | Leave |
| D2 Approve or refuse leave | hr | Mostafiz | 10 | Leave to approve |
| D3 Cancel leave | hr | Mostafiz | 10 | Leave |
| D4 Only approved leave counts | hr | Mostafiz | 3 | None (rule) |
| D5 Print a leave letter | web | Sharif | 2 | Leave letter |
| E1 Check in and check out | hr | Mostafiz | 8 | Today |
| E2 Spot a forgotten check-out | hr | Mostafiz | 2 | Attendance |
| E3 Build the weekly roster | hr | Mostafiz | 10 | Roster |
| F1 Move open orders when leave is approved | core | Sazzad | 5 | Leave to approve |
| F2 Choose the colleague fairly | core | Sazzad | 5 | None (rule) |
| F3 Keep orders waiting when nobody is eligible | core | Sazzad | 3 | Late and unowned, Today |
| F4 Move waiting orders at the next check-in | core | Sazzad | 4 | Today |
| F5 Route a book fair enquiry to the person at the stall | hr | Mostafiz | 6 | New enquiry |
| F6 Keep the owner history after a cancel | core | Sazzad | 3 | Enquiry |
| F7 Change an owner by hand | crm | Sefat | 4 | Enquiry, Late and unowned |
| G1 Get clear errors | core | Sazzad | 2 | Every form |
| G2 See Dhaka time and taka everywhere | core | Sazzad | 3 | Every screen |
| G3 Read my notices | crm | Sefat | 6 | The bell on every screen, Notices |
| G4 Use the screens in Bangla, on a phone and with the keyboard | web | Sharif | 4 | Every screen |
| G5 Keep a history of key changes | core | Sazzad | 2 | Enquiry history |

Stories per unit: crm 10, core 11, hr 8, web 2. Total: 31.
