# Infrastructure

AWS infrastructure for `finance-reporter`, managed with Terraform.

- **AWS Region:** `us-east-1`

## Phase 1: Terraform state bucket

Learning notes and documentation used while building [the bootstrap configuration](bootstrap/main.tf).

### Documentation worked through

| Documentation | What I used it to understand |
| --- | --- |
| [S3 bucket resource](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/s3_bucket) | Creating a bucket, choosing its namespace, and understanding `force_destroy`. The Terraform resource label and the actual AWS bucket name serve different purposes. |
| [Caller identity data source](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/data-sources/caller_identity) | Reading the current AWS account ID and using it in the bucket name. |
| [S3 bucket namespaces](https://docs.aws.amazon.com/AmazonS3/latest/userguide/gpbucketnamespaces.html) | Using the account-regional namespace with the required `<chosen-name>-<account-id>-<region>-an` naming pattern. |
| [Terraform lifecycle: prevent_destroy](https://developer.hashicorp.com/terraform/language/meta-arguments/lifecycle#prevent_destroy) | Blocking Terraform plans that would destroy the bucket while the lifecycle rule remains in the configuration. This does not block deletion through the AWS console. |
| [S3 bucket versioning resource](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/s3_bucket_versioning) | Enabling versioning through a separate resource that references the existing bucket's ID. Separate configuration resources do not create additional buckets. |

### Configuration so far

- The bucket name includes the AWS account ID and region, with `bucket_namespace = "account-regional"`.
- `force_destroy = false` prevents Terraform from emptying the bucket to delete it.
- `prevent_destroy = true` adds protection against destruction through Terraform.
- Versioning is configured with `status = "Enabled"` to retain previous state object versions.

These notes describe the configuration written so far; deployment and validation are not yet recorded here.

### Next reading

- [S3 public access block resource](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/s3_bucket_public_access_block): configure the four public-access protections on the existing bucket.
