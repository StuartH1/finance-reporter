data "aws_caller_identity" "current" {}
data "aws_region" "current" {}


resource "aws_s3_bucket" "tf-state-bucket" {
  bucket           = format("s3-bucket-for-terraform-state-%s-%s-an", data.aws_caller_identity.current.account_id, data.aws_region.current.region)
  bucket_namespace = "account-regional"
  force_destroy    = false
  lifecycle {
    prevent_destroy = true
  }

  tags = {
    Name = "S3 bucket for Terraform state"
  }
}

resource "aws_s3_bucket_versioning" "tf-state-bucket-versioning" {
  bucket = aws_s3_bucket.tf-state-bucket.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "tf-state-bucket-server-side-encryption-configuration" {
  bucket = aws_s3_bucket.tf-state-bucket.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}


resource "aws_s3_bucket_public_access_block" "tf-state-bucket-public-access-block" {
  bucket                  = aws_s3_bucket.tf-state-bucket.id
  block_public_acls       = true
  block_public_policy     = true
  restrict_public_buckets = true
  ignore_public_acls      = true
}
