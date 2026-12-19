# FrostLink — AWS Cleanup & Emergency Shutdown Guide

Use this guide after the hackathon demo (or immediately if budget alerts reach `$80–$90`).

## 1. Safe Teardown Order (`demo` Environment)
1. **Export anything you want to keep** (optional): sample DynamoDB records or CloudWatch log screenshots for your submission.
2. **Delete the SAM/CloudFormation stack:**
   ```bash
   sam delete --stack-name frostlink-demo --region <YOUR_REGION>
   ```
   Removes: API Gateway HTTP API, Lambda function, IAM execution role, Cognito User Pool/Client, CloudWatch Log Group, and DynamoDB table (if not retained).
3. **Check for orphaned resources:**
   - **DynamoDB:** Confirm `frostlink-demo-table` is deleted (or intentionally retained).
   - **CloudWatch Logs:** Confirm `/aws/lambda/frostlink-demo-api` is deleted (otherwise it expires automatically in 14 days).
   - **S3 SAM artifact bucket:** Empty and delete `aws-sam-cli-managed-default-samclisourcebucket-*` if no other SAM stacks use it.
4. **Disconnect Vercel / GitHub secrets:**
   - Remove `AWS_DEPLOY_ROLE_ARN` from GitHub Environment secrets so accidental CD runs cannot re-provision resources.
   - Optionally pause or delete the Vercel project after judging closes.

## 2. Emergency Cost-Stop Procedure (If Spend Spikes)
1. Pause the frontend on Vercel (stops user traffic).
2. Set Lambda reserved concurrency to `0` or disable the API Gateway stage route temporarily (halts invocations immediately without deleting data).
3. Inspect CloudWatch Logs & AWS Cost Explorer to identify the offending endpoint or client IP.
4. Only delete the stack once any needed audit/demo evidence is saved.
5. Note: **AWS Budgets alerts do not automatically stop charges.** Always run the steps above manually if an alert fires.
