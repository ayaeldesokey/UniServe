# What was corrected / added compared with the Word file

| # | Issue in the Word file | Fix in UniServe |
|---|---|---|
| 1 | Only 3 services; the Figma design has 6 | All 6 services (+ complaint as a service type) |
| 2 | `users` has no active flag, but Admin must "deactivate" accounts | `users.is_active` |
| 3 | `status_updates.employee_id` is mandatory, but the first status (Pending) is created by the system | `employee_id` is nullable; first row = "Request submitted" |
| 4 | Rejection reason CHECK allowed an empty string | CHECK uses `length(trim(comment)) > 0` |
| 5 | Service form is just one `details` text, but each service needs different fields | `service_fields` + `request_details` (snapshot) tables |
| 6 | Notifications only for students; employees also need to know about new requests | `notifications.user_id` (any user) |
| 7 | Role/child-table consistency was "left to the application" | SQLite triggers enforce it; role is immutable |
| 8 | Final statuses not protected | Approved/Rejected are final (API + trigger) |
| 9 | Services need processing time, icon, type | `processing_time`, `icon`, `category` columns |
| 10 | Phone number (in the design) missing | `users.phone` |
| 11 | Student ID Replacement asked for data the system already has (student number, faculty) | Taken from the student's profile |
| 12 | Uploaded file only stored by name | Stored securely, validated by content, downloadable only by owner/staff |
| 13 | Admin could edit request statuses in the design | Only employees change statuses (matches the use-case table) |
| 14 | Random reference numbers | Sequential `US-<year>-<id>` |
