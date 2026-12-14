
provider "aws" {
  region = "us-east-1"

  default_tags {
    tags = {
      Project     = "finance-reporter"
      Environment = "dev"
      ManagedBy   = "terraform"
    }
  }
}
