terraform {
  # S3-native locking requires Terraform CLI 1.10 or newer.
  required_version = ">= 1.10.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "= 6.75.0"
    }
  }

  backend "s3" {
    # Supply bucket during terraform init using -backend-config.
    key          = "dev/foundation/terraform.tfstate"
    region       = "us-east-1"
    use_lockfile = true
  }
}
