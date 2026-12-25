# AWS Amplify Gen 3 Free Tier / Basic Plan Cost Breakdown

**Project:** Surface & Light Lab (`surface-lab`)  
**Region:** `ap-southeast-2` (Asia Pacific - Sydney)  
**Plan:** AWS Amplify Gen 3 Basic Plan (Free Tier)  
**Projected Monthly Cost (Hackathon & Demo Traffic):** **$0.00 / month**

## Resource Inventory

| Resource | Service / Type | Configuration | Billing Model | Projected Monthly Cost |
|---|---|---|---|---|
| Web Hosting & Global CDN | AWS Amplify Gen 3 Hosting | Static SPA (`dist/`) with `spa_fallback: "/index.html"`, automatic HTTPS certificate | Basic Plan Free Tier (serverless CDN + build minutes included) | **$0.00** |
| Managed Database | AWS Amplify Gen 3 Managed Postgres | `maxBackendCapacityUnits: 1`, `backupRetentionDays: 1`, scale-to-zero / serverless usage | Basic Plan Free Tier (measured CU-hours: `0.0` at launch) | **$0.00** |
| Data API | AWS Amplify Gen 3 PostgREST Data API | Auto-provisioned HTTPS endpoint behind publishable key + Postgres Row Level Security (RLS) | Included with Amplify Gen 3 Backend | **$0.00** |
| Web Application Firewall | AWS Amplify Managed Firewall (AWS WAF Managed Rule Groups) | `Secured by default` (no custom Web ACL created) | Included by default on Basic Plan | **$0.00** |
| IAM & Logging | Scoped Environment Role + CloudWatch Database Logs | Least-privilege `SCOPED` role, free-tier log ingestion | AWS Free Tier | **$0.00** |

## Cost Guardrails Enforced
- **Zero always-on compute:** No EC2 instances, no NAT Gateways, no ECS/EKS clusters, no RDS provisioned instances.
- **Explicit database caps in `amplify.jsonc`:** `maxBackendCapacityUnits: 1` and `backupRetentionDays: 1` prevent accidental scale-up beyond Basic plan limits.
- **Zero paid add-ons:** No custom WAF Web ACL, no VPC peering/networking add-on, no third-party paid integrations.
- **Client-side physics & rendering:** All 8 interactive optical/shadow/refraction labs run 100% in the browser at 60 fps, sending network requests only when users browse, publish, or upvote presets in the Cloud Surface Preset Gallery.
