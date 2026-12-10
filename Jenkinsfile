
pipeline {
  agent any

  options {
    disableConcurrentBuilds()
    skipDefaultCheckout()
  }

  parameters {
    string(name: 'SONAR_CLOUD_ORGANIZATION', defaultValue: 'balloprotel', description: 'Clé de l’organisation SonarCloud existante')
    string(name: 'SONAR_CLOUD_PROJECT_KEY', defaultValue: 'BALLOPROTEL_Projet_collaB26', description: 'Clé exacte du projet SonarCloud existant')
    booleanParam(
      name: 'DEMO_FAILURE',
      defaultValue: false,
      description: 'Déclencher volontairement un échec pour la démonstration'
    )
  }

  environment {
    COMPOSE_PROJECT_NAME = 'collector-jenkins-app'
    JENKINS_CONTAINER = 'collector-jenkins'
    API_URL = 'http://api-gateway:3000'
    CATALOG_URL = 'http://catalog-service:3001'
    LISTING_URL = 'http://listing-service:3002'
    NOTIFICATION_URL = 'http://notification-service:3003'
    KEYCLOAK_URL = 'http://keycloak:8080'
    FRONTEND_URL = 'http://web:8080'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Repository structure') {
      steps {
        sh '''
          set -eu
          test -f README.md
          test -f package.json
          test -f package-lock.json
          test -f compose.yaml
          test -f scripts/test-microservices.sh
          test -f docs/05-prototype/TESTS-EQUIPE.md
          docker compose config -q
          echo "Repository structure OK"
        '''
      }
    }

    stage('Install dependencies') {
      steps {
        sh 'npm ci --ignore-scripts'
      }
    }

    stage('Lint') {
      steps {
        sh 'npm run lint'
      }
    }

    stage('Unit tests') {
      steps {
        sh 'npm run test:coverage'
        sh 'test -s coverage/lcov.info'
      }
    }

    stage('SonarCloud Analysis & Quality Gate') {
      steps {
        script {
          if (!params.SONAR_CLOUD_ORGANIZATION?.trim() || !params.SONAR_CLOUD_PROJECT_KEY?.trim()) {
            error('Renseigner les clés de l’organisation et du projet SonarCloud existants.')
          }
          def scannerHome = tool 'SonarScanner'
          withCredentials([string(credentialsId: 'sonarcloud-token', variable: 'SONAR_TOKEN')]) {
            withEnv(["SONAR_SCANNER_HOME=${scannerHome}", 'SONAR_HOST_URL=https://sonarcloud.io']) {
              timeout(time: 15, unit: 'MINUTES') {
                sh '''
                  set +x
                  "$SONAR_SCANNER_HOME/bin/sonar-scanner" \
                    -Dsonar.organization="$SONAR_CLOUD_ORGANIZATION" \
                    -Dsonar.projectKey="$SONAR_CLOUD_PROJECT_KEY" \
                    -Dsonar.sources=. \
                    -Dsonar.tests=apps,services,tests \
                    -Dsonar.exclusions="**/node_modules/**,**/dist/**,**/coverage/**,**/*.test.js,**/*.spec.js,tests/**,**/playwright-report/**,**/test-results/**" \
                    -Dsonar.test.inclusions="**/*.test.js,**/*.spec.js,tests/**" \
                    -Dsonar.qualitygate.wait=true \
                    -Dsonar.qualitygate.timeout=600
                '''
              }
            }
          }
        }
      }
    }

    stage('Build workspaces') {
      steps {
        sh 'npm run build'
      }
    }

    stage('Dependency security audit') {
      steps {
        sh 'npm audit --audit-level=high'
      }
    }

    stage('Build container images') {
      steps {
        sh 'docker compose build'
      }
    }

    stage('Distributed integration') {
      steps {
        sh '''
          set -eu
          network="${COMPOSE_PROJECT_NAME}_default"

          if ! docker compose up -d --wait --wait-timeout 180; then
            docker compose ps -a || true
            docker compose logs --tail=80 || true
            exit 1
          fi

          if ! docker network inspect \
              --format '{{range .Containers}}{{println .Name}}{{end}}' "$network" |
              grep -Fxq "$JENKINS_CONTAINER"; then
            docker network connect "$network" "$JENKINS_CONTAINER"
          fi

          bash scripts/test-microservices.sh
        '''
      }

      post {
        always {
          sh '''
            docker network disconnect "${COMPOSE_PROJECT_NAME}_default" "$JENKINS_CONTAINER" 2>/dev/null || true
            docker compose down --remove-orphans
          '''
        }
      }
    }

    stage('Intentional failure demo') {
      when {
        expression { return params.DEMO_FAILURE }
      }
      steps {
        sh 'npm run ci:demo-failure'
      }
    }
  }

  post {
    success {
      echo 'Collector.shop Jenkins pipeline succeeded.'
    }
    failure {
      echo 'Collector.shop Jenkins pipeline failed. Check Console Output for the failing stage.'
    }
  }
}
