# Declares which provider plugins Terraform installs and their allowed versions.

terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  backend "s3" {
    bucket = "s3-bucket-for-terraform-state-136492549821-us-east-1-an"
    key    = "bootstrap/terraform.tfstate"
    region = "us-east-1"
  }
}
