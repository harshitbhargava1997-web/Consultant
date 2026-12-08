import './success.css';
// Browser tab title for every School Success page (owner, 8 December 2026: "School Success" everywhere). The root
// layout's "Vision | School Learning Platform" stays for the Vision literacy programme at /.
export const metadata={title:'School Success',description:'School Success: lesson planning, teacher evidence and reviews, school reports and School Growth 360°.'};
export default function SuccessLayout({children}){return <div className="success-app">{children}</div>;}
